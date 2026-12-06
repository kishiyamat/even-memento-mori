import { clampDay, parseDate, toOrdinal, type DateParts } from './calendar';
import {
  isFinanceEventInProjection,
  projectFinance,
  type FinanceProjection,
} from './finance';
import type { Settings } from './settings';
import {
  DEFAULT_WORK_PROJECT_MONTHS,
  getLovedOneFrequency,
  getPeopleFrequency,
  isWorkProjectMonths,
} from './settings';
import {
  getLovedOneAssumptions,
  LEISURE_KINDS,
  type LovedOne,
  type LeisureKind,
} from './loved-ones';

export const LIFE_EXPECTANCY = 84.13;
export const LIFE_DATA_YEAR = 2024;
export const LIFE_SOURCE_URL =
  'https://www.ipss.go.jp/p-toukei/jmd/00/STATS/E0per.txt';
const DAY_MS = 86_400_000;
const BENCHMARK_AGE = Math.floor(LIFE_EXPECTANCY);
const BENCHMARK_EXTRA_DAYS = Math.round(
  (LIFE_EXPECTANCY - BENCHMARK_AGE) * 365.2425,
);
const PEOPLE_INTERVAL_DAYS: Record<
  Exclude<ReturnType<typeof getPeopleFrequency>, null>,
  number
> = {
  weekly: 7,
  daily: 7,
  biweekly: 14,
  monthly: 365.2425 / 12,
  quarterly: 365.2425 / 4,
  annually: 365.2425,
  none: Infinity,
};

function anniversary(birth: DateParts, age: number): DateParts {
  const year = birth.year + age;
  return {
    year,
    month: birth.month,
    day: clampDay(year, birth.month, birth.day),
  };
}

function monthAnniversary(start: DateParts, months: number): DateParts {
  const absoluteMonth = start.year * 12 + start.month - 1 + months;
  const year = Math.floor(absoluteMonth / 12);
  const month = (absoluteMonth % 12) + 1;
  return { year, month, day: clampDay(year, month, start.day) };
}

function fractionalAge(birth: DateParts, ordinal: number): number {
  let age = new Date(ordinal * DAY_MS).getUTCFullYear() - birth.year;
  let prior = toOrdinal(anniversary(birth, age));
  if (prior > ordinal) {
    age -= 1;
    prior = toOrdinal(anniversary(birth, age));
  }
  const next = toOrdinal(anniversary(birth, age + 1));
  return age + (ordinal - prior) / (next - prior);
}

export type LovedOneProjection = {
  initials: string;
  relationship: LovedOne['relationship'];
  age: number;
  meanAge: number;
  standardDeviation: number;
  weeks: number | null;
  lowWeeks: number | null;
  highWeeks: number | null;
  trips: number | null;
  meals: number | null;
  leisure: Partial<Record<LeisureKind, number>>;
};

export type ProjectScenario = { months: number; count: number | null };

export type WorkProjects = {
  oneYear: number;
  fiveYears: number;
  tenYears: number;
};

export type Projection = {
  currentAge: number;
  remainingDays: number;
  peopleWeeks: number | null;
  workHours: number | null;
  workProjects: WorkProjects | null;
  projectScenarios: ProjectScenario[];
  finance: FinanceProjection | null;
  financeWithInheritance: FinanceProjection | null;
  lovedOnes: LovedOneProjection[];
};

function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-x * x);
  return 0.5 * (1 + (z < 0 ? -erf : erf));
}

function positivePart(mean: number, deviation: number): number {
  if (deviation === 0) return Math.max(mean, 0);
  const z = mean / deviation;
  const density = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  return mean * normalCdf(z) + deviation * density;
}

function expectedCappedYears(
  mean: number,
  deviation: number,
  cap: number,
): number {
  if (cap <= 0) return 0;
  if (deviation === 0) return Math.min(Math.max(mean, 0), cap);
  return Math.min(
    cap,
    Math.max(
      0,
      positivePart(mean, deviation) - positivePart(mean - cap, deviation),
    ),
  );
}

export function calculateProjection(
  settings: Settings,
  today: string,
): Projection {
  const birth = parseDate(settings.birthDate);
  const current = parseDate(today);
  if (!birth || !current) throw new RangeError('Invalid calendar date');
  const currentOrdinal = toOrdinal(current);
  const birthOrdinal = toOrdinal(birth);
  if (currentOrdinal < birthOrdinal)
    throw new RangeError('Today is before birth date');

  const currentAge = fractionalAge(birth, currentOrdinal);
  const horizonOrdinal =
    toOrdinal(anniversary(birth, BENCHMARK_AGE)) + BENCHMARK_EXTRA_DAYS;
  const remainingDays = Math.max(0, horizonOrdinal - currentOrdinal);
  const frequency = getPeopleFrequency(settings);
  const peopleWeeks =
    frequency === null
      ? null
      : Math.floor(remainingDays / PEOPLE_INTERVAL_DAYS[frequency]);

  let workHours: number | null = null;
  if (settings.workHoursPerWeek !== null) {
    if (settings.workHoursPerWeek === 0) workHours = 0;
    else if (settings.workEndAge !== null) {
      const workEnd = toOrdinal(anniversary(birth, settings.workEndAge));
      const workDays = Math.max(
        0,
        Math.min(horizonOrdinal, workEnd) - currentOrdinal,
      );
      workHours = (workDays / 7) * settings.workHoursPerWeek;
    }
  }

  let workProjects: WorkProjects | null = null;
  const workEnd =
    settings.workEndAge === null
      ? null
      : Math.min(
          horizonOrdinal,
          toOrdinal(anniversary(birth, settings.workEndAge)),
        );
  let wholeMonths = 0;
  if (workEnd !== null) {
    const endDate = new Date(workEnd * DAY_MS);
    const endParts = {
      year: endDate.getUTCFullYear(),
      month: endDate.getUTCMonth() + 1,
      day: endDate.getUTCDate(),
    };
    const monthDifference =
      (endParts.year - current.year) * 12 + endParts.month - current.month;
    wholeMonths = Math.max(
      0,
      monthDifference -
        (toOrdinal(monthAnniversary(current, monthDifference)) > workEnd
          ? 1
          : 0),
    );
    workProjects = {
      oneYear: Math.floor(wholeMonths / 12),
      fiveYears: Math.floor(wholeMonths / 60),
      tenYears: Math.floor(wholeMonths / 120),
    };
  }

  const configuredMonths = isWorkProjectMonths(settings.workProjectMonths)
    ? settings.workProjectMonths
    : DEFAULT_WORK_PROJECT_MONTHS;
  const projectScenarios = configuredMonths.map((months): ProjectScenario => ({
    months,
    count: workEnd === null ? null : Math.floor(wholeMonths / months),
  }));

  const horizonAge = fractionalAge(birth, horizonOrdinal);
  const financeAge =
    remainingDays === 0 ? Math.max(currentAge, horizonAge) : currentAge;
  const financeSettings = settings.financeRequiresReturnReview
    ? null
    : settings.finance;
  const finance = financeSettings
    ? projectFinance(financeSettings, financeAge, horizonAge, {
        workEndAge: settings.workEndAge,
      })
    : null;
  const financeWithInheritance =
    financeSettings?.inheritance &&
    isFinanceEventInProjection(
      financeSettings.inheritance,
      financeAge,
      horizonAge,
    )
      ? projectFinance(financeSettings, financeAge, horizonAge, {
          includeInheritance: true,
          workEndAge: settings.workEndAge,
        })
      : null;
  const lovedOnes = (settings.lovedOnes ?? []).map((person) => {
    const assumptions = getLovedOneAssumptions(person, today);
    const capYears = remainingDays / 365.2425;
    const ownMean = assumptions.meanAge - assumptions.age;
    const personFrequency = getLovedOneFrequency(person, settings);
    const interval =
      personFrequency === null ? null : PEOPLE_INTERVAL_DAYS[personFrequency];
    const toWeeks = (years: number) =>
      Math.floor((years * 365.2425) / (interval ?? Infinity));
    const expectedYears = expectedCappedYears(
      ownMean,
      assumptions.standardDeviation,
      capYears,
    );
    const low = Math.min(
      capYears,
      Math.max(0, ownMean - assumptions.standardDeviation),
    );
    const high = Math.min(
      capYears,
      Math.max(0, ownMean + assumptions.standardDeviation),
    );
    return {
      initials: person.initials,
      relationship: person.relationship,
      ...assumptions,
      weeks: interval === null ? null : toWeeks(expectedYears),
      lowWeeks: interval === null ? null : toWeeks(low),
      highWeeks: interval === null ? null : toWeeks(high),
      trips:
        person.tripsPerYear === undefined
          ? null
          : Math.floor(expectedYears * person.tripsPerYear),
      meals:
        person.mealsPerYear === undefined
          ? null
          : Math.floor(expectedYears * person.mealsPerYear),
      leisure: LEISURE_KINDS.reduce<Partial<Record<LeisureKind, number>>>(
        (counts, kind) => {
          const rate = person.leisurePerYear?.[kind];
          if (rate !== undefined)
            counts[kind] = Math.floor(expectedYears * rate);
          return counts;
        },
        {},
      ),
    };
  });

  return {
    currentAge,
    remainingDays,
    peopleWeeks,
    workHours,
    workProjects,
    projectScenarios,
    finance,
    financeWithInheritance,
    lovedOnes,
  };
}

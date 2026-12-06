import { clampDay, parseDate, toOrdinal, type DateParts } from './calendar';
import {
  isFinanceEventInProjection,
  projectFinance,
  type FinanceProjection,
} from './finance';
import type { Settings } from './settings';
import { getLovedOneFrequency, getPeopleFrequency } from './settings';
import { getLovedOneAssumptions, type LovedOne } from './loved-ones';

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
};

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
  if (settings.workEndAge !== null) {
    const workEnd = Math.min(
      horizonOrdinal,
      toOrdinal(anniversary(birth, settings.workEndAge)),
    );
    const yearDifference =
      new Date(workEnd * DAY_MS).getUTCFullYear() - current.year;
    const wholeYears = Math.max(
      0,
      yearDifference -
        (toOrdinal(anniversary(current, yearDifference)) > workEnd ? 1 : 0),
    );
    workProjects = {
      oneYear: wholeYears,
      fiveYears: Math.floor(wholeYears / 5),
      tenYears: Math.floor(wholeYears / 10),
    };
  }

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
    };
  });

  return {
    currentAge,
    remainingDays,
    peopleWeeks,
    workHours,
    workProjects,
    finance,
    financeWithInheritance,
    lovedOnes,
  };
}

import { clampDay, parseDate, toOrdinal, type DateParts } from './calendar';
import {
  isFinanceEventInProjection,
  projectFinance,
  type FinanceProjection,
} from './finance';
import type { Settings } from './settings';
import { getPeopleFrequency } from './settings';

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

export type Projection = {
  currentAge: number;
  remainingDays: number;
  peopleWeeks: number | null;
  workHours: number | null;
  finance: FinanceProjection | null;
  financeWithInheritance: FinanceProjection | null;
};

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

  const horizonAge = fractionalAge(birth, horizonOrdinal);
  const financeAge =
    remainingDays === 0 ? Math.max(currentAge, horizonAge) : currentAge;
  const financeSettings = settings.financeRequiresReturnReview
    ? null
    : settings.finance;
  const finance = financeSettings
    ? projectFinance(financeSettings, financeAge, horizonAge)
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
        })
      : null;
  return {
    currentAge,
    remainingDays,
    peopleWeeks,
    workHours,
    finance,
    financeWithInheritance,
  };
}

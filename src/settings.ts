import type { EvenAppBridge } from '@evenrealities/even_hub_sdk';
import { isBirthDate, localDate } from './calendar';
import { isCurrencyCode } from './currency';
import { isFinanceSettings, type FinanceSettings } from './finance';
import { isLovedOne, type LovedOne } from './loved-ones';
import { isPeopleFrequency, type PeopleFrequency } from './frequency';
export { PEOPLE_FREQUENCIES, isPeopleFrequency } from './frequency';
export type { PeopleFrequency } from './frequency';
export {
  LEISURE_KINDS,
  LOVED_ONE_RELATIONS,
  MAX_EVENTS_PER_YEAR,
  normalizeInitials,
} from './loved-ones';
export type { LeisureKind, LovedOne, LovedOneRelation } from './loved-ones';

export type Language = 'en' | 'ja';
export type Settings = {
  birthDate: string;
  language: Language;
  peopleHoursPerWeek: number | null;
  peopleFrequency?: PeopleFrequency | null;
  workHoursPerWeek: number | null;
  workEndAge: number | null;
  workProjectMonths?: number[];
  finance: FinanceSettings | null;
  currency?: string;
  financeRequiresReturnReview?: true;
  lovedOnes?: LovedOne[];
};

export const DEFAULT_WORK_PROJECT_MONTHS = [12, 60, 120];
export const MAX_WORK_PROJECT_MONTHS = 1200;

export function isWorkProjectMonths(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    [0, 1, 2].every((index) => {
      const months = value[index];
      return (
        Number.isInteger(months) &&
        months >= 1 &&
        months <= MAX_WORK_PROJECT_MONTHS
      );
    })
  );
}

export function getPeopleFrequency(settings: Settings): PeopleFrequency | null {
  if (settings.peopleFrequency !== undefined) return settings.peopleFrequency;
  if (settings.peopleHoursPerWeek === null) return null;
  return settings.peopleHoursPerWeek > 0 ? 'weekly' : 'none';
}

export function getLovedOneFrequency(
  person: LovedOne,
  settings: Settings,
): PeopleFrequency | null {
  return person.frequency === undefined
    ? getPeopleFrequency(settings)
    : person.frequency;
}

const STORAGE_KEY = 'memento-mori.settings';
const VERSION = 4;
export const DEFAULT_STARTING_AGE = 40;

export function validateSettings(
  value: unknown,
  today: string,
): Settings | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.birthDate !== 'string' ||
    !isBirthDate(candidate.birthDate, today) ||
    (candidate.language !== 'en' && candidate.language !== 'ja')
  )
    return null;

  const peopleHoursPerWeek = candidate.peopleHoursPerWeek ?? null;
  const peopleFrequency = candidate.peopleFrequency;
  const workHoursPerWeek = candidate.workHoursPerWeek ?? null;
  const workEndAge = candidate.workEndAge ?? null;
  const finance = candidate.finance ?? null;
  const financeRequiresReturnReview = candidate.financeRequiresReturnReview;
  const currency = candidate.currency;
  const lovedOnes = candidate.lovedOnes;
  const workProjectMonths = candidate.workProjectMonths;
  const validHours = (hours: unknown): hours is number | null =>
    hours === null ||
    (typeof hours === 'number' &&
      Number.isFinite(hours) &&
      hours >= 0 &&
      hours <= 168);
  const validPeopleFrequency = (
    frequency: unknown,
  ): frequency is PeopleFrequency | null =>
    frequency === null || isPeopleFrequency(frequency);
  if (
    (peopleFrequency !== undefined && !validPeopleFrequency(peopleFrequency)) ||
    !validHours(peopleHoursPerWeek) ||
    !validHours(workHoursPerWeek) ||
    (workProjectMonths !== undefined &&
      !isWorkProjectMonths(workProjectMonths)) ||
    (peopleFrequency === undefined &&
      peopleHoursPerWeek !== null &&
      workHoursPerWeek !== null &&
      peopleHoursPerWeek + workHoursPerWeek > 168) ||
    (workEndAge !== null &&
      (typeof workEndAge !== 'number' ||
        !Number.isInteger(workEndAge) ||
        workEndAge < 0 ||
        workEndAge > 120)) ||
    (finance !== null && !isFinanceSettings(finance)) ||
    (finance !== null &&
      isFinanceSettings(finance) &&
      (finance.annualLaborIncome ?? 0) > 0 &&
      workEndAge === null) ||
    (lovedOnes !== undefined &&
      (!Array.isArray(lovedOnes) ||
        !lovedOnes.every((person) => isLovedOne(person, today)))) ||
    (currency !== undefined && !isCurrencyCode(currency)) ||
    (financeRequiresReturnReview !== undefined &&
      (financeRequiresReturnReview !== true || finance === null))
  )
    return null;
  return {
    birthDate: candidate.birthDate,
    language: candidate.language,
    peopleHoursPerWeek,
    ...(peopleFrequency === undefined
      ? {}
      : { peopleFrequency: peopleFrequency as PeopleFrequency | null }),
    workHoursPerWeek,
    workEndAge,
    ...(workProjectMonths === undefined
      ? {}
      : { workProjectMonths: [...workProjectMonths] }),
    finance,
    ...(lovedOnes === undefined
      ? {}
      : {
          lovedOnes: (lovedOnes as LovedOne[]).map((person) => ({
            initials: person.initials,
            relationship: person.relationship,
            age: person.age,
            ageDate: person.ageDate,
            ...(person.meanAge === undefined
              ? {}
              : { meanAge: person.meanAge }),
            ...(person.standardDeviation === undefined
              ? {}
              : { standardDeviation: person.standardDeviation }),
            ...(person.frequency === undefined
              ? {}
              : { frequency: person.frequency }),
            ...(person.tripsPerYear === undefined
              ? {}
              : { tripsPerYear: person.tripsPerYear }),
            ...(person.mealsPerYear === undefined
              ? {}
              : { mealsPerYear: person.mealsPerYear }),
            ...(person.leisurePerYear === undefined
              ? {}
              : { leisurePerYear: { ...person.leisurePerYear } }),
          })),
        }),
    ...(currency === undefined ? {} : { currency }),
    ...(financeRequiresReturnReview === true
      ? { financeRequiresReturnReview: true as const }
      : {}),
  };
}

export async function loadSettings(
  storage: Pick<EvenAppBridge, 'getLocalStorage'>,
  today: string,
): Promise<Settings | null> {
  const stored = await storage.getLocalStorage(STORAGE_KEY);
  if (!stored) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as Record<string, unknown>;
    if (record.version === VERSION)
      return validateSettings(record.settings, today);
    if (
      (record.version === 2 || record.version === 3) &&
      record.settings &&
      typeof record.settings === 'object'
    ) {
      const legacy = record.settings as Record<string, unknown>;
      return validateSettings(
        {
          ...legacy,
          ...(legacy.finance ? { currency: 'JPY' } : {}),
          ...(record.version === 2 && legacy.finance
            ? { financeRequiresReturnReview: true }
            : {}),
        },
        today,
      );
    }
    if (
      record.version === 1 &&
      record.settings &&
      typeof record.settings === 'object'
    ) {
      const legacy = record.settings as Record<string, unknown>;
      if (
        typeof legacy.birthDate !== 'string' ||
        (legacy.language !== 'en' && legacy.language !== 'ja')
      )
        return null;
      return validateSettings(
        {
          birthDate: legacy.birthDate,
          language: legacy.language,
          peopleHoursPerWeek: null,
          workHoursPerWeek: null,
          workEndAge: null,
          finance: null,
        },
        today,
      );
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveSettings(
  storage: Pick<EvenAppBridge, 'setLocalStorage'>,
  settings: Settings,
): Promise<void> {
  const validated = validateSettings(settings, localDate());
  if (!validated) throw new Error('Invalid settings');
  const saved = await storage.setLocalStorage(
    STORAGE_KEY,
    JSON.stringify({ version: VERSION, settings: validated }),
  );
  if (!saved) throw new Error('Settings could not be saved');
}

export function defaultLanguage(locale: string): Language {
  return locale.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

import type { EvenAppBridge } from '@evenrealities/even_hub_sdk';
import { isBirthDate, localDate } from './calendar';
import { isCurrencyCode } from './currency';
import { isFinanceSettings, type FinanceSettings } from './finance';

export type Language = 'en' | 'ja';
export type Settings = {
  birthDate: string;
  language: Language;
  peopleHoursPerWeek: number | null;
  workHoursPerWeek: number | null;
  workEndAge: number | null;
  finance: FinanceSettings | null;
  currency?: string;
  financeRequiresReturnReview?: true;
};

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
  const workHoursPerWeek = candidate.workHoursPerWeek ?? null;
  const workEndAge = candidate.workEndAge ?? null;
  const finance = candidate.finance ?? null;
  const financeRequiresReturnReview = candidate.financeRequiresReturnReview;
  const currency = candidate.currency;
  const validHours = (hours: unknown): hours is number | null =>
    hours === null ||
    (typeof hours === 'number' &&
      Number.isFinite(hours) &&
      hours >= 0 &&
      hours <= 168);
  if (
    !validHours(peopleHoursPerWeek) ||
    !validHours(workHoursPerWeek) ||
    (peopleHoursPerWeek !== null &&
      workHoursPerWeek !== null &&
      peopleHoursPerWeek + workHoursPerWeek > 168) ||
    (workEndAge !== null &&
      (typeof workEndAge !== 'number' ||
        !Number.isInteger(workEndAge) ||
        workEndAge < 0 ||
        workEndAge > 120)) ||
    (finance !== null && !isFinanceSettings(finance)) ||
    (currency !== undefined && !isCurrencyCode(currency)) ||
    (financeRequiresReturnReview !== undefined &&
      (financeRequiresReturnReview !== true || finance === null))
  )
    return null;
  return {
    birthDate: candidate.birthDate,
    language: candidate.language,
    peopleHoursPerWeek,
    workHoursPerWeek,
    workEndAge,
    finance,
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
  if (!validateSettings(settings, localDate()))
    throw new Error('Invalid settings');
  const saved = await storage.setLocalStorage(
    STORAGE_KEY,
    JSON.stringify({ version: VERSION, settings }),
  );
  if (!saved) throw new Error('Settings could not be saved');
}

export function defaultLanguage(locale: string): Language {
  return locale.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

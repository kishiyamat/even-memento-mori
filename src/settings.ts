import type { EvenAppBridge } from '@evenrealities/even_hub_sdk';
import {
  DEFAULT_SPRING,
  DEFAULT_SUMMER,
  isBirthDate,
  isLifespan,
  isMonthDay,
  localDate,
  type MonthDay,
  type Metrics,
} from './calendar';

export type Language = 'en' | 'ja';
export type MetricKey = keyof Metrics;
export type Settings = {
  birthDate: string;
  lifespan: number;
  language: Language;
  items: MetricKey[];
  spring: MonthDay;
  summer: MonthDay;
};

export const METRIC_KEYS: MetricKey[] = [
  'days',
  'years',
  'months',
  'weeks',
  'elapsedPercent',
  'weekends',
  'springs',
  'summers',
  'christmases',
  'birthdays',
  'newYears',
];

const STORAGE_KEY = 'memento-mori.settings';
const VERSION = 1;

function validSettings(value: unknown, today: string): Settings | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.birthDate !== 'string' ||
    !isBirthDate(candidate.birthDate, today) ||
    typeof candidate.lifespan !== 'number' ||
    !isLifespan(candidate.birthDate, candidate.lifespan) ||
    (candidate.language !== 'en' && candidate.language !== 'ja') ||
    !Array.isArray(candidate.items) ||
    candidate.items.length === 0 ||
    !candidate.items.every((item) => METRIC_KEYS.includes(item as MetricKey))
  )
    return null;

  const spring =
    candidate.spring === undefined ? DEFAULT_SPRING : candidate.spring;
  const summer =
    candidate.summer === undefined ? DEFAULT_SUMMER : candidate.summer;
  if (!isMonthDay(spring) || !isMonthDay(summer)) return null;
  return {
    birthDate: candidate.birthDate,
    lifespan: candidate.lifespan,
    language: candidate.language,
    items: [...new Set(candidate.items as MetricKey[])],
    spring,
    summer,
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
    if (record.version !== VERSION) return null;
    return validSettings(record.settings, today);
  } catch {
    return null;
  }
}

export async function saveSettings(
  storage: Pick<EvenAppBridge, 'setLocalStorage'>,
  settings: Settings,
): Promise<void> {
  if (!validSettings(settings, localDate()))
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

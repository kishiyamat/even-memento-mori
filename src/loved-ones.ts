import { getLifeTableDefaults } from './life-table';
import { clampDay, parseDate, toOrdinal } from './calendar';
import { isPeopleFrequency, type PeopleFrequency } from './frequency';

export const LOVED_ONE_RELATIONS = [
  'parent',
  'child',
  'partner',
  'friend',
  'family',
  'colleague',
  'other',
] as const;
export type LovedOneRelation = (typeof LOVED_ONE_RELATIONS)[number];
export const MAX_EVENTS_PER_YEAR = 365;
export const LEISURE_KINDS = [
  'movies',
  'concerts',
  'outings',
  'sports',
] as const;
export type LeisureKind = (typeof LEISURE_KINDS)[number];
export type LovedOne = {
  initials: string;
  relationship: LovedOneRelation;
  age: number;
  ageDate: string;
  meanAge?: number;
  standardDeviation?: number;
  frequency?: PeopleFrequency | null;
  tripsPerYear?: number;
  mealsPerYear?: number;
  leisurePerYear?: Partial<Record<LeisureKind, number>>;
};

export function normalizeInitials(value: string): string | null {
  const normalized = value
    .normalize('NFKC')
    .replace(/[.\s]/gu, '')
    .toUpperCase();
  return /^[A-Z]{1,3}$/u.test(normalized) ? normalized : null;
}

export function isLovedOne(value: unknown, today: string): value is LovedOne {
  if (!value || typeof value !== 'object') return false;
  const person = value as Record<string, unknown>;
  const date =
    typeof person.ageDate === 'string' ? parseDate(person.ageDate) : undefined;
  const current = parseDate(today);
  return (
    typeof person.initials === 'string' &&
    normalizeInitials(person.initials) === person.initials &&
    LOVED_ONE_RELATIONS.some((relation) => relation === person.relationship) &&
    Number.isInteger(person.age) &&
    Number(person.age) >= 0 &&
    Number(person.age) <= 120 &&
    date !== undefined &&
    current !== undefined &&
    toOrdinal(date) <= toOrdinal(current) &&
    (person.meanAge === undefined ||
      (typeof person.meanAge === 'number' &&
        Number.isFinite(person.meanAge) &&
        typeof person.age === 'number' &&
        person.meanAge >= person.age &&
        person.meanAge <= 150)) &&
    (person.standardDeviation === undefined ||
      (typeof person.standardDeviation === 'number' &&
        Number.isFinite(person.standardDeviation) &&
        person.standardDeviation >= 0 &&
        person.standardDeviation <= 50)) &&
    (person.frequency === undefined ||
      person.frequency === null ||
      isPeopleFrequency(person.frequency)) &&
    (person.tripsPerYear === undefined ||
      (typeof person.tripsPerYear === 'number' &&
        Number.isFinite(person.tripsPerYear) &&
        person.tripsPerYear >= 0 &&
        person.tripsPerYear <= MAX_EVENTS_PER_YEAR)) &&
    (person.mealsPerYear === undefined ||
      (typeof person.mealsPerYear === 'number' &&
        Number.isFinite(person.mealsPerYear) &&
        person.mealsPerYear >= 0 &&
        person.mealsPerYear <= MAX_EVENTS_PER_YEAR)) &&
    (person.leisurePerYear === undefined ||
      (typeof person.leisurePerYear === 'object' &&
        person.leisurePerYear !== null &&
        !Array.isArray(person.leisurePerYear) &&
        Object.keys(person.leisurePerYear).every((key) =>
          LEISURE_KINDS.some((kind) => kind === key),
        ) &&
        Object.values(person.leisurePerYear).every(
          (rate) =>
            typeof rate === 'number' &&
            Number.isFinite(rate) &&
            rate >= 0 &&
            rate <= MAX_EVENTS_PER_YEAR,
        )))
  );
}

export function getLovedOneAssumptions(
  person: LovedOne,
  today: string,
): {
  age: number;
  meanAge: number;
  standardDeviation: number;
} {
  const start = parseDate(person.ageDate);
  const current = parseDate(today);
  if (!start || !current || toOrdinal(current) < toOrdinal(start))
    throw new RangeError('Invalid loved one age date');
  let age = person.age;
  const elapsedYear = current.year - start.year;
  const anniversary = {
    year: current.year,
    month: start.month,
    day: clampDay(current.year, start.month, start.day),
  };
  age +=
    toOrdinal(anniversary) <= toOrdinal(current)
      ? elapsedYear
      : elapsedYear - 1;
  const lookupAge = Math.min(age, 120);
  const defaults = getLifeTableDefaults(lookupAge);
  defaults.meanAge += Math.max(0, age - lookupAge);
  return {
    age,
    meanAge: person.meanAge ?? defaults.meanAge,
    standardDeviation: person.standardDeviation ?? defaults.standardDeviation,
  };
}

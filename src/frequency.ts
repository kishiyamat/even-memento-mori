export const PEOPLE_FREQUENCIES = [
  'daily',
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
  'annually',
  'none',
] as const;

export type PeopleFrequency = (typeof PEOPLE_FREQUENCIES)[number];

export function isPeopleFrequency(value: unknown): value is PeopleFrequency {
  return PEOPLE_FREQUENCIES.some((frequency) => frequency === value);
}

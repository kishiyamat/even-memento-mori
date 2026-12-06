export type MonthDay = { month: number; day: number };

export const DEFAULT_SPRING: MonthDay = { month: 4, day: 1 };
export const DEFAULT_SUMMER: MonthDay = { month: 7, day: 1 };

export type Metrics = {
  days: number;
  weeks: number;
  months: number;
  years: number;
  elapsedPercent: number;
  weekends: number;
  springs: number;
  summers: number;
  christmases: number;
  birthdays: number;
  newYears: number;
};

export type DateParts = { year: number; month: number; day: number };

const DAY_MS = 86_400_000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/u;

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function parseDate(value: string): DateParts | undefined {
  if (value.length !== 10) return undefined;
  const match = DATE_PATTERN.exec(value);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month)
  )
    return undefined;
  return { year, month, day };
}

export function toOrdinal({ year, month, day }: DateParts): number {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime() / DAY_MS;
}

function formatDate({ year, month, day }: DateParts): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function clampDay(year: number, month: number, day: number): number {
  return Math.min(day, daysInMonth(year, month));
}

function addMonths(date: DateParts, count: number): DateParts | undefined {
  const absoluteMonth = date.year * 12 + date.month - 1 + count;
  const year = Math.floor(absoluteMonth / 12);
  const month = (absoluteMonth % 12) + 1;
  if (year < 1 || year > 9999) return undefined;
  return { year, month, day: clampDay(year, month, date.day) };
}

function countAnnualEvent(
  start: DateParts,
  end: DateParts,
  month: number,
  day: number,
): number {
  if (toOrdinal(start) >= toOrdinal(end)) return 0;
  let count = end.year - start.year + 1;
  const first = toOrdinal({
    year: start.year,
    month,
    day: clampDay(start.year, month, day),
  });
  const last = toOrdinal({
    year: end.year,
    month,
    day: clampDay(end.year, month, day),
  });
  if (first < toOrdinal(start)) count -= 1;
  if (last >= toOrdinal(end)) count -= 1;
  return Math.max(0, count);
}

function countSaturdays(startOrdinal: number, endOrdinal: number): number {
  // Ordinal zero is 1970-01-01, a Thursday. Thursday is weekday 4 (Sunday = 0).
  const epochWeekday = 4;
  const saturdayWeekday = 6;
  const weekdayOffset = (7 + saturdayWeekday - epochWeekday) % 7;
  const prefixAdjustment = 6 - weekdayOffset;
  const before = (ordinal: number) =>
    Math.floor((ordinal + prefixAdjustment) / 7);
  return before(endOrdinal) - before(startOrdinal);
}

export function isMonthDay(value: unknown): value is MonthDay {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('month' in value) ||
    !('day' in value)
  )
    return false;
  const candidate = value as { month: unknown; day: unknown };
  if (!Number.isInteger(candidate.month) || !Number.isInteger(candidate.day))
    return false;
  const month = candidate.month as number;
  const day = candidate.day as number;
  return (
    month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(2000, month)
  );
}

export function localDate(date = new Date()): string {
  return formatDate({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  });
}

export function isBirthDate(value: string, today: string): boolean {
  const birth = parseDate(value);
  const current = parseDate(today);
  return (
    birth !== undefined &&
    current !== undefined &&
    toOrdinal(birth) <= toOrdinal(current)
  );
}

export function ageFromBirthDate(
  birthDate: string,
  today: string,
): number | null {
  const birth = parseDate(birthDate);
  const current = parseDate(today);
  if (!birth || !current || toOrdinal(birth) > toOrdinal(current)) return null;
  let age = current.year - birth.year;
  if (
    current.month < birth.month ||
    (current.month === birth.month &&
      current.day < clampDay(current.year, birth.month, birth.day))
  )
    age -= 1;
  return age;
}

export function birthDateForAge(age: number, today: string): string | null {
  const current = parseDate(today);
  if (!current || !Number.isSafeInteger(age) || age < 0) return null;
  const year = current.year - age;
  if (year < 1) return null;
  return formatDate({
    year,
    month: current.month,
    day: clampDay(year, current.month, current.day),
  });
}

export function isLifespan(birthDate: string, years: number): boolean {
  const birth = parseDate(birthDate);
  return (
    birth !== undefined &&
    Number.isSafeInteger(years) &&
    years > 0 &&
    birth.year + years <= 9999
  );
}

export function calculateMetrics(input: {
  birthDate: string;
  lifespan: number;
  spring: MonthDay;
  summer: MonthDay;
  today: string;
}): Metrics {
  const birth = parseDate(input.birthDate);
  const today = parseDate(input.today);
  if (!birth || !today || toOrdinal(birth) > toOrdinal(today))
    throw new RangeError('Invalid birth date or today');
  if (!isLifespan(input.birthDate, input.lifespan))
    throw new RangeError('Invalid lifespan');
  if (!isMonthDay(input.spring) || !isMonthDay(input.summer))
    throw new RangeError('Invalid seasonal date');

  const end: DateParts = {
    year: birth.year + input.lifespan,
    month: birth.month,
    day: clampDay(birth.year + input.lifespan, birth.month, birth.day),
  };
  const startOrdinal = toOrdinal(today);
  const endOrdinal = toOrdinal(end);
  const totalDays = endOrdinal - toOrdinal(birth);
  if (startOrdinal >= endOrdinal) {
    return {
      days: 0,
      weeks: 0,
      months: 0,
      years: 0,
      elapsedPercent: 100,
      weekends: 0,
      springs: 0,
      summers: 0,
      christmases: 0,
      birthdays: 0,
      newYears: 0,
    };
  }
  const days = endOrdinal - startOrdinal;
  let months = (end.year - today.year) * 12 + end.month - today.month;
  const monthCandidate = addMonths(today, months);
  if (monthCandidate && toOrdinal(monthCandidate) > endOrdinal) months -= 1;
  const years = Math.floor(months / 12);
  const weekends = countSaturdays(startOrdinal, endOrdinal);

  return {
    days,
    weeks: Math.floor(days / 7),
    months,
    years,
    elapsedPercent: Math.min(
      99.9,
      Math.round(((totalDays - days) / totalDays) * 1000) / 10,
    ),
    weekends,
    springs: countAnnualEvent(today, end, input.spring.month, input.spring.day),
    summers: countAnnualEvent(today, end, input.summer.month, input.summer.day),
    christmases: countAnnualEvent(today, end, 12, 25),
    birthdays: countAnnualEvent(today, end, birth.month, birth.day),
    newYears: countAnnualEvent(today, end, 1, 1),
  };
}

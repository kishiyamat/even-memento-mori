import { describe, expect, it } from 'vitest';
import {
  calculateMetrics,
  DEFAULT_SPRING,
  DEFAULT_SUMMER,
  isBirthDate,
  isLifespan,
  isMonthDay,
  localDate,
} from './calendar';

const base = {
  birthDate: '2000-02-29',
  lifespan: 80,
  spring: DEFAULT_SPRING,
  summer: DEFAULT_SUMMER,
  today: '2040-02-28',
};

describe('calendar input helpers', () => {
  it('accepts valid month-days including February 29', () => {
    expect(isMonthDay({ month: 2, day: 29 })).toBe(true);
    expect(isMonthDay({ month: 4, day: 31 })).toBe(false);
    expect(isMonthDay(null)).toBe(false);
  });

  it('validates real birth dates and safe lifespans', () => {
    expect(isBirthDate('2000-02-29', '2000-02-29')).toBe(true);
    expect(isBirthDate('2001-02-29', '2020-01-01')).toBe(false);
    expect(isBirthDate('2021-01-01', '2020-12-31')).toBe(false);
    expect(isLifespan('2000-02-29', 80)).toBe(true);
    expect(isLifespan('9990-01-01', 10)).toBe(false);
  });

  it('formats local calendar components', () => {
    expect(localDate(new Date(2024, 0, 2, 23, 59))).toBe('2024-01-02');
  });
});

describe('calculateMetrics', () => {
  it('calculates inclusive today and exclusive lifespan end events', () => {
    const metrics = calculateMetrics({
      birthDate: '2000-12-25',
      lifespan: 40,
      today: '2040-12-25',
      spring: DEFAULT_SPRING,
      summer: DEFAULT_SUMMER,
    });
    expect(metrics.days).toBe(0);
    expect(metrics.christmases).toBe(0);
    expect(metrics.birthdays).toBe(0);
  });

  it('returns the full lifespan when today equals the birth date', () => {
    const metrics = calculateMetrics({ ...base, today: base.birthDate });
    expect(metrics.years).toBe(base.lifespan);
    expect(metrics.months).toBe(base.lifespan * 12);
  });

  it('clamps February 29 anniversaries in common years', () => {
    const metrics = calculateMetrics({ ...base, today: '2021-02-28' });
    expect(metrics.birthdays).toBe(59);
    expect(metrics.days).toBeGreaterThan(0);
  });

  it('returns zero remaining values and 100 percent at or after the end', () => {
    const end = calculateMetrics({
      ...base,
      lifespan: 40,
      today: '2040-02-29',
    });
    const after = calculateMetrics({
      ...base,
      lifespan: 40,
      today: '2041-01-01',
    });
    for (const metrics of [end, after]) {
      expect(metrics).toEqual({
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
      });
    }
  });

  it('caps rounded elapsed percentage before the end date', () => {
    const metrics = calculateMetrics({
      ...base,
      birthDate: '2000-01-01',
      lifespan: 100,
      today: '2099-12-31',
    });
    expect(metrics.elapsedPercent).toBe(99.9);
  });

  it('counts Saturdays and configured seasonal dates within the range', () => {
    const metrics = calculateMetrics({
      birthDate: '2023-06-02',
      lifespan: 1,
      today: '2024-02-28',
      spring: { month: 2, day: 29 },
      summer: { month: 3, day: 1 },
    });
    expect(metrics.springs).toBe(1);
    expect(metrics.summers).toBe(1);
    expect(metrics.weekends).toBeGreaterThan(0);
  });

  it('counts a Saturday at the start and excludes a Saturday end date', () => {
    const saturdayToSunday = calculateMetrics({
      birthDate: '2023-06-02',
      lifespan: 1,
      today: '2024-06-01',
      spring: DEFAULT_SPRING,
      summer: DEFAULT_SUMMER,
    });
    const fridayToSaturday = calculateMetrics({
      birthDate: '2023-06-01',
      lifespan: 1,
      today: '2024-05-31',
      spring: DEFAULT_SPRING,
      summer: DEFAULT_SUMMER,
    });
    expect(saturdayToSunday.weekends).toBe(1);
    expect(fridayToSaturday.weekends).toBe(0);
  });

  it('uses calendar month arithmetic for January 31 to February 28', () => {
    const metrics = calculateMetrics({
      birthDate: '2022-02-28',
      lifespan: 1,
      today: '2023-01-31',
      spring: DEFAULT_SPRING,
      summer: DEFAULT_SUMMER,
    });
    expect(metrics.months).toBe(1);
  });

  it('clamps a February 29 seasonal event to February 28 in common years', () => {
    const metrics = calculateMetrics({
      birthDate: '2020-02-29',
      lifespan: 2,
      today: '2021-02-27',
      spring: { month: 2, day: 29 },
      summer: DEFAULT_SUMMER,
    });
    expect(metrics.springs).toBe(1);
  });

  it('matches range-based reference counts for representative date ranges', () => {
    const ranges = [
      { today: '2024-02-27', birthDate: '2000-02-29', lifespan: 25 },
      { today: '2023-12-24', birthDate: '2000-12-24', lifespan: 24 },
      { today: '2099-12-31', birthDate: '2000-12-31', lifespan: 100 },
    ];
    for (const range of ranges) {
      const birthYear = Number(range.birthDate.slice(0, 4));
      const birthMonth = Number(range.birthDate.slice(5, 7));
      const birthDay = Number(range.birthDate.slice(8, 10));
      const endYear = birthYear + range.lifespan;
      const endDay =
        birthMonth === 2 && birthDay === 29 && endYear % 4 !== 0
          ? 28
          : birthDay;
      const endDate = `${endYear}-${String(birthMonth).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
      const metrics = calculateMetrics({
        birthDate: range.birthDate,
        lifespan: range.lifespan,
        today: range.today,
        spring: { month: 2, day: 29 },
        summer: { month: 7, day: 1 },
      });
      const start = Date.parse(`${range.today}T00:00:00Z`);
      const end = Date.parse(`${endDate}T00:00:00Z`);
      let weekends = 0;
      for (let timestamp = start; timestamp < end; timestamp += 86_400_000) {
        if (new Date(timestamp).getUTCDay() === 6) weekends += 1;
      }
      expect(metrics.weekends).toBe(weekends);

      const eventCount = (month: number, day: number) => {
        let count = 0;
        for (let timestamp = start; timestamp < end; timestamp += 86_400_000) {
          const date = new Date(timestamp);
          if (
            month === 2 &&
            day === 29 &&
            date.getUTCMonth() === 1 &&
            date.getUTCDate() ===
              (new Date(
                Date.UTC(date.getUTCFullYear(), 1, 29),
              ).getUTCMonth() === 1
                ? 29
                : 28)
          )
            count += 1;
          else if (
            (month !== 2 || day !== 29) &&
            date.getUTCMonth() + 1 === month &&
            date.getUTCDate() === day
          ) {
            count += 1;
          }
        }
        return count;
      };
      expect(metrics.springs).toBe(eventCount(2, 29));
    }
  });

  it('rejects invalid calculation inputs', () => {
    expect(() => calculateMetrics({ ...base, today: '2023-02-29' })).toThrow(
      RangeError,
    );
    expect(() => calculateMetrics({ ...base, lifespan: 0 })).toThrow(
      RangeError,
    );
    expect(() =>
      calculateMetrics({ ...base, spring: { month: 4, day: 31 } }),
    ).toThrow(RangeError);
  });
});

import { describe, expect, it } from 'vitest';
import { calculateProjection, LIFE_EXPECTANCY } from './projection';
import { ageFromBirthDate, birthDateForAge } from './calendar';
import type { Settings } from './settings';

const settings: Settings = {
  birthDate: '2000-02-29',
  language: 'en',
  peopleHoursPerWeek: 10,
  workHoursPerWeek: 40,
  workEndAge: 65,
  finance: null,
};

describe('life projection', () => {
  it('uses shared life expectancy and handles leap-day anniversaries', () => {
    const result = calculateProjection(settings, '2024-02-28');
    expect(result.currentAge).toBeCloseTo(24);
    expect(result.remainingDays).toBeGreaterThan(60 * 365);
    expect(result.peopleHours).toBeCloseTo((result.remainingDays / 7) * 10);
    expect(LIFE_EXPECTANCY).toBe(84.13);
  });

  it('ends work on the configured birthday and makes unconfigured estimates null', () => {
    const result = calculateProjection(settings, '2024-02-28');
    const expectedDays =
      (Date.UTC(2065, 1, 28) - Date.UTC(2024, 1, 28)) / 86_400_000;
    expect(result.workHours).toBeCloseTo((expectedDays / 7) * 40, -1);
    expect(
      calculateProjection(
        { ...settings, workHoursPerWeek: 0, workEndAge: null },
        '2024-02-28',
      ).workHours,
    ).toBe(0);
    expect(
      calculateProjection(
        { ...settings, workHoursPerWeek: 40, workEndAge: null },
        '2024-02-28',
      ).workHours,
    ).toBeNull();
  });

  it('returns zero at the horizon and rejects a clock before birth', () => {
    expect(calculateProjection(settings, '2084-04-17').remainingDays).toBe(0);
    expect(() => calculateProjection(settings, '1999-12-31')).toThrow(
      RangeError,
    );
  });

  it('keeps finance unchanged past the horizon within the same integer age', () => {
    const result = calculateProjection(
      {
        ...settings,
        birthDate: '1986-12-05',
        finance: {
          assets: 100,
          annualReturnPct: 0,
          inflationPct: 0,
          bands: [{ fromAge: 0, annualInflow: 0, annualOutflow: 0 }],
          parentSpending: { age: 84, amount: 50 },
          inheritance: { age: 84, amount: 500 },
        },
      },
      '2071-01-22',
    );
    expect(result.finance?.endBalance).toBe(100);
    expect(result.financeWithInheritance).toBeNull();
  });

  it('keeps finance and calendar time aligned with one day left', () => {
    const result = calculateProjection(
      {
        ...settings,
        birthDate: '1986-12-05',
        finance: {
          assets: 0,
          annualReturnPct: 0,
          inflationPct: 0,
          bands: [{ fromAge: 0, annualInflow: 3_650_000, annualOutflow: 0 }],
        },
      },
      '2071-01-20',
    );
    expect(result.remainingDays).toBe(1);
    expect(result.finance?.endBalance).toBeCloseTo(10_000);
  });

  it('does not project migrated finance until the after-tax return is reviewed', () => {
    const result = calculateProjection(
      {
        ...settings,
        finance: {
          assets: 100_000,
          annualReturnPct: 4,
          inflationPct: 2,
          bands: [{ fromAge: 0, annualInflow: 0, annualOutflow: 0 }],
        },
        financeRequiresReturnReview: true,
      },
      '2024-02-28',
    );
    expect(result.finance).toBeNull();
  });

  it('converts integer ages to and from leap-safe reference dates', () => {
    expect(ageFromBirthDate('2000-02-29', '2024-02-28')).toBe(23);
    expect(ageFromBirthDate('2000-02-29', '2024-02-29')).toBe(24);
    expect(ageFromBirthDate('2000-02-29', '2025-02-28')).toBe(25);
    expect(ageFromBirthDate('2025-01-01', '2024-12-31')).toBeNull();
    expect(birthDateForAge(40, '2024-02-29')).toBe('1984-02-29');
    expect(birthDateForAge(40, '2023-02-28')).toBe('1983-02-28');
    expect(birthDateForAge(1.5, '2024-02-29')).toBeNull();
    expect(birthDateForAge(3000, '2024-02-29')).toBeNull();
  });
});

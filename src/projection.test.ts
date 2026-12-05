import { describe, expect, it } from 'vitest';
import { calculateProjection, LIFE_EXPECTANCY } from './projection';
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
});

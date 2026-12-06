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
  it('projects loved ones independently with expected and central range weeks', () => {
    const lovedOnes = [
      {
        initials: 'A',
        relationship: 'parent' as const,
        age: 70,
        ageDate: '2024-02-28',
        meanAge: 90,
        standardDeviation: 0,
      },
      {
        initials: 'B',
        relationship: 'friend' as const,
        age: 30,
        ageDate: '2024-02-28',
        meanAge: 90,
        standardDeviation: 10,
      },
    ];
    const result = calculateProjection(
      { ...settings, birthDate: '2000-02-29', lovedOnes },
      '2024-02-28',
    );
    expect(result.lovedOnes).toHaveLength(2);
    expect(result.lovedOnes[0].weeks).toBe(result.lovedOnes[0].lowWeeks);
    expect(result.lovedOnes[0].weeks).toBe(result.lovedOnes[0].highWeeks);
    expect(result.lovedOnes[1].weeks).toBeGreaterThan(
      result.lovedOnes[0].weeks!,
    );
    expect(result.lovedOnes[1].lowWeeks).toBeLessThan(
      result.lovedOnes[1].highWeeks!,
    );
    expect(result.lovedOnes[1].highWeeks).toBeLessThanOrEqual(
      result.peopleWeeks!,
    );
  });

  it('caps loved one estimates at the user horizon and respects unset cadence', () => {
    const person = {
      initials: 'P',
      relationship: 'parent' as const,
      age: 80,
      ageDate: '2024-02-28',
      meanAge: 140,
      standardDeviation: 0,
    };
    const weekly = calculateProjection(
      { ...settings, lovedOnes: [person] },
      '2024-02-28',
    );
    expect(weekly.lovedOnes[0].weeks).toBeLessThanOrEqual(weekly.peopleWeeks!);
    const unset = calculateProjection(
      { ...settings, peopleFrequency: null, lovedOnes: [person] },
      '2024-02-28',
    );
    expect(unset.lovedOnes[0]).toMatchObject({
      weeks: null,
      lowWeeks: null,
      highWeeks: null,
    });
    const zero = calculateProjection(
      { ...settings, lovedOnes: [{ ...person, age: 120, meanAge: 120 }] },
      '2024-02-28',
    );
    expect(zero.lovedOnes[0].weeks).toBe(0);
  });

  it('uses shared life expectancy and handles leap-day anniversaries', () => {
    const result = calculateProjection(settings, '2024-02-28');
    expect(result.currentAge).toBeCloseTo(24);
    expect(result.remainingDays).toBeGreaterThan(60 * 365);
    expect(result.peopleWeeks).toBe(Math.floor(result.remainingDays / 7));
    expect(LIFE_EXPECTANCY).toBe(84.13);
  });

  it('counts complete intervals using the selected frequency and shared day horizon', () => {
    const cases = [
      ['daily', 7],
      ['weekly', 7],
      ['biweekly', 14],
      ['monthly', 365.2425 / 12],
      ['quarterly', 365.2425 / 4],
      ['annually', 365.2425],
    ] as const;
    for (const [peopleFrequency, intervalDays] of cases) {
      const result = calculateProjection(
        { ...settings, birthDate: '1986-12-05', peopleFrequency },
        '2070-01-22',
      );
      expect(result.peopleWeeks).toBe(
        Math.floor(result.remainingDays / intervalDays),
      );
    }
    expect(
      calculateProjection(
        { ...settings, peopleFrequency: 'none' },
        '2024-02-28',
      ).peopleWeeks,
    ).toBe(0);
    expect(
      calculateProjection({ ...settings, peopleFrequency: null }, '2024-02-28')
        .peopleWeeks,
    ).toBeNull();
  });

  it('projects each loved one at their own cadence and inherits for older records', () => {
    const lovedOnes = [
      {
        initials: 'D',
        relationship: 'friend' as const,
        age: 70,
        ageDate: '2024-02-28',
        meanAge: 90,
        standardDeviation: 0,
        frequency: 'daily' as const,
      },
      {
        initials: 'W',
        relationship: 'friend' as const,
        age: 70,
        ageDate: '2024-02-28',
        meanAge: 90,
        standardDeviation: 0,
        frequency: 'weekly' as const,
      },
      {
        initials: 'M',
        relationship: 'friend' as const,
        age: 70,
        ageDate: '2024-02-28',
        meanAge: 90,
        standardDeviation: 0,
        frequency: 'monthly' as const,
      },
      {
        initials: 'L',
        relationship: 'friend' as const,
        age: 70,
        ageDate: '2024-02-28',
        meanAge: 90,
        standardDeviation: 0,
      },
      {
        initials: 'N',
        relationship: 'friend' as const,
        age: 70,
        ageDate: '2024-02-28',
        meanAge: 90,
        standardDeviation: 0,
        frequency: null,
      },
    ];
    const result = calculateProjection(
      { ...settings, peopleFrequency: 'weekly', lovedOnes },
      '2024-02-28',
    );
    expect(result.lovedOnes[0].weeks).toBe(result.lovedOnes[1].weeks);
    expect(result.lovedOnes[2].weeks).toBeLessThan(result.lovedOnes[1].weeks!);
    expect(result.lovedOnes[3].weeks).toBe(result.lovedOnes[1].weeks);
    expect(result.lovedOnes[4].weeks).toBeNull();
    expect(result.lovedOnes[0].weeks).toBe(Math.floor((20 * 365.2425) / 7));
  });

  it('projects configured trips and meals from capped expected remaining years', () => {
    const lovedOne = {
      initials: 'P',
      relationship: 'parent' as const,
      age: 70,
      ageDate: '2024-02-28',
      meanAge: 90,
      standardDeviation: 0,
      frequency: 'monthly' as const,
      tripsPerYear: 1.25,
      mealsPerYear: 0,
    };
    const result = calculateProjection(
      { ...settings, lovedOnes: [lovedOne] },
      '2024-02-28',
    );
    expect(result.lovedOnes[0]).toMatchObject({
      trips: 25,
      meals: 0,
      weeks: Math.floor((20 * 365.2425) / (365.2425 / 12)),
    });
    expect(
      calculateProjection(
        { ...settings, lovedOnes: [{ ...lovedOne, mealsPerYear: undefined }] },
        '2024-02-28',
      ).lovedOnes[0].meals,
    ).toBeNull();
  });

  it('projects configured leisure rates while preserving zero and omission', () => {
    const lovedOne = {
      initials: 'P',
      relationship: 'parent' as const,
      age: 70,
      ageDate: '2024-02-28',
      meanAge: 90,
      standardDeviation: 0,
      leisurePerYear: { movies: 1.5, sports: 0 },
    };
    expect(
      calculateProjection({ ...settings, lovedOnes: [lovedOne] }, '2024-02-28')
        .lovedOnes[0].leisure,
    ).toEqual({ movies: 30, sports: 0 });
  });

  it('projects configured month intervals with leap day and month-end clamping', () => {
    const result = calculateProjection(
      {
        ...settings,
        birthDate: '2000-03-31',
        workEndAge: 24,
        workProjectMonths: [1, 2, 3],
      },
      '2024-01-31',
    );
    expect(result.projectScenarios).toEqual([
      { months: 1, count: 2 },
      { months: 2, count: 1 },
      { months: 3, count: 0 },
    ]);
    expect(result.workProjects).toEqual({
      oneYear: 0,
      fiveYears: 0,
      tenYears: 0,
    });
  });

  it('uses default durations and nulls counts when retirement is unset', () => {
    expect(
      calculateProjection(settings, '2024-02-28').projectScenarios.map(
        ({ months }) => months,
      ),
    ).toEqual([12, 60, 120]);
    expect(
      calculateProjection({ ...settings, workEndAge: null }, '2024-02-28')
        .projectScenarios,
    ).toEqual([
      { months: 12, count: null },
      { months: 60, count: null },
      { months: 120, count: null },
    ]);
  });

  it('counts whole work project years through the earlier retirement or life horizon', () => {
    const fromAge30 = calculateProjection(
      { ...settings, birthDate: '2000-01-01', workEndAge: 35 },
      '2030-06-15',
    );
    expect(fromAge30.workProjects).toEqual({
      oneYear: 4,
      fiveYears: 0,
      tenYears: 0,
    });
    expect(
      calculateProjection(
        { ...settings, birthDate: '2000-01-01', workEndAge: 35 },
        '2035-01-01',
      ).workProjects,
    ).toEqual({ oneYear: 0, fiveYears: 0, tenYears: 0 });
    expect(
      calculateProjection(
        { ...settings, birthDate: '2000-01-01', workEndAge: 35 },
        '2035-01-02',
      ).workProjects,
    ).toEqual({ oneYear: 0, fiveYears: 0, tenYears: 0 });
    expect(
      calculateProjection(
        { ...settings, birthDate: '2000-01-01', workEndAge: null },
        '2030-06-15',
      ).workProjects,
    ).toBeNull();
  });

  it('scales work project counts from whole calendar years to retirement', () => {
    const settingsAt25 = {
      ...settings,
      birthDate: '2000-12-06',
      workEndAge: 51,
    };
    expect(
      calculateProjection(settingsAt25, '2026-12-06').workProjects,
    ).toEqual({ oneYear: 25, fiveYears: 5, tenYears: 2 });
    expect(
      calculateProjection(settingsAt25, '2026-12-07').workProjects,
    ).toEqual({ oneYear: 24, fiveYears: 4, tenYears: 2 });
  });

  it('floors interval boundaries and returns zero at the horizon', () => {
    const weekBefore = calculateProjection(
      { ...settings, peopleFrequency: 'weekly' },
      '2024-02-28',
    );
    expect(weekBefore.peopleWeeks).toBe(
      Math.floor(weekBefore.remainingDays / 7),
    );
    expect(
      calculateProjection(
        { ...settings, peopleFrequency: 'weekly' },
        '2084-04-17',
      ).peopleWeeks,
    ).toBe(0);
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

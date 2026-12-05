import { describe, expect, it } from 'vitest';
import { getLovedOneAssumptions, normalizeInitials } from './loved-ones';
import { calculateProjection } from './projection';
import type { Settings } from './settings';

describe('loved one inputs', () => {
  it('normalizes initials without accepting full names', () => {
    expect(normalizeInitials('ｊ.  d')).toBe('JD');
    expect(normalizeInitials('A.B.C.')).toBe('ABC');
    expect(normalizeInitials('Alex')).toBeNull();
    expect(normalizeInitials('A- B')).toBeNull();
  });

  it('ages by completed civil anniversaries and applies supplied assumptions', () => {
    const person = {
      initials: 'JD',
      relationship: 'friend' as const,
      age: 30,
      ageDate: '2020-02-29',
      meanAge: 90,
      standardDeviation: 0,
    };
    expect(getLovedOneAssumptions(person, '2021-02-27')).toEqual({
      age: 30,
      meanAge: 90,
      standardDeviation: 0,
    });
    expect(getLovedOneAssumptions(person, '2021-02-28')).toEqual({
      age: 31,
      meanAge: 90,
      standardDeviation: 0,
    });
  });
  it('keeps an old mean override and its positive deviation tail after elapsed aging', () => {
    const settings: Settings = {
      birthDate: '2000-01-01',
      language: 'en',
      peopleHoursPerWeek: null,
      peopleFrequency: 'weekly',
      workHoursPerWeek: null,
      workEndAge: null,
      finance: null,
      lovedOnes: [
        {
          initials: 'X',
          relationship: 'other',
          age: 80,
          ageDate: '2000-01-01',
          meanAge: 80,
          standardDeviation: 40,
        },
      ],
    };
    const result = calculateProjection(settings, '2026-01-01').lovedOnes[0];
    expect(result.age).toBe(106);
    expect(result.weeks).toBeGreaterThan(0);
    expect(result.highWeeks).toBeGreaterThan(result.lowWeeks!);
  });

  it('retains the positive tail for an override just below attained age', () => {
    const settings: Settings = {
      birthDate: '2000-01-01',
      language: 'en',
      peopleHoursPerWeek: null,
      peopleFrequency: 'weekly',
      workHoursPerWeek: null,
      workEndAge: null,
      finance: null,
      lovedOnes: [
        {
          initials: 'Y',
          relationship: 'other',
          age: 40,
          ageDate: '2026-01-01',
          meanAge: 40,
          standardDeviation: 0.000001,
        },
      ],
    };
    const estimate = calculateProjection(settings, '2026-01-01').lovedOnes[0];
    expect(estimate.weeks).toBe(0);
    expect(estimate.highWeeks).toBe(0);
    expect(Number.isFinite(estimate.weeks)).toBe(true);
  });

  it('clamps life table lookup safely after age 120', () => {
    const person = {
      initials: 'X',
      relationship: 'other' as const,
      age: 120,
      ageDate: '1900-01-01',
    };
    expect(getLovedOneAssumptions(person, '2026-01-01').age).toBe(246);
    expect(
      getLovedOneAssumptions(person, '2026-01-01').meanAge,
    ).toBeGreaterThan(111);
  });
});

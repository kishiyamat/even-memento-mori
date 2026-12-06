import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_STARTING_AGE,
  getPeopleFrequency,
  getLovedOneFrequency,
  isPeopleFrequency,
  PEOPLE_FREQUENCIES,
  defaultLanguage,
  DEFAULT_WORK_PROJECT_MONTHS,
  MAX_WORK_PROJECT_MONTHS,
  isWorkProjectMonths,
  loadSettings,
  saveSettings,
  validateSettings,
  type Settings,
} from './settings';

const sample: Settings = {
  birthDate: '1990-02-28',
  language: 'en',
  peopleHoursPerWeek: 20,
  workHoursPerWeek: 40,
  workEndAge: 65,
  finance: {
    assets: 100_000,
    annualReturnPct: 4,
    inflationPct: 2,
    bands: [{ fromAge: 0, annualInflow: 50_000, annualOutflow: 40_000 }],
  },
};

describe('settings persistence', () => {
  it('requires a work end age only when labor income is positive', () => {
    const finance = { ...sample.finance!, annualLaborIncome: 1_000 };
    expect(
      validateSettings({ ...sample, finance, workEndAge: null }, '2026-12-05'),
    ).toBeNull();
    expect(
      validateSettings({ ...sample, finance, workEndAge: 65 }, '2026-12-05')
        ?.finance,
    ).toEqual(finance);
    expect(
      validateSettings(
        {
          ...sample,
          finance: { ...finance, annualLaborIncome: 0 },
          workEndAge: null,
        },
        '2026-12-05',
      ),
    ).not.toBeNull();
    expect(
      validateSettings(
        { ...sample, finance: sample.finance, workEndAge: null },
        '2026-12-05',
      ),
    ).not.toBeNull();
  });
  it('saves and restores one versioned value', async () => {
    let stored = '';
    const storage = {
      setLocalStorage: vi.fn(async (_key: string, value: string) => {
        stored = value;
        return true;
      }),
      getLocalStorage: vi.fn(async () => stored),
    };
    await saveSettings(storage, sample);
    expect(JSON.parse(stored)).toMatchObject({ version: 4, settings: sample });
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(sample);
  });

  it('saves and restores additive finance events in version 4', async () => {
    const withEvents: Settings = {
      ...sample,
      finance: {
        ...sample.finance!,
        parentSpending: { age: 70, amount: 1_000_000 },
        inheritance: { age: 75, amount: 2_000_000 },
      },
    };
    let stored = '';
    const storage = {
      setLocalStorage: vi.fn(async (_key: string, value: string) => {
        stored = value;
        return true;
      }),
      getLocalStorage: vi.fn(async () => stored),
    };
    await saveSettings(storage, withEvents);
    expect(JSON.parse(stored)).toMatchObject({
      version: 4,
      settings: withEvents,
    });
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(
      withEvents,
    );
  });

  it('saves and restores new planned spending entries in version 4', async () => {
    const withSpending: Settings = {
      ...sample,
      finance: {
        ...sample.finance!,
        spending: [
          { age: 70, amount: 1_000_000, recipient: 'parent' },
          { age: 72, amount: 2_000_000, recipient: 'child' },
          { age: 74, amount: 3_000_000, recipient: 'partner' },
          { age: 76, amount: 4_000_000, recipient: 'friend' },
        ],
      },
    };
    let stored = '';
    const storage = {
      setLocalStorage: vi.fn(async (_key: string, value: string) => {
        stored = value;
        return true;
      }),
      getLocalStorage: vi.fn(async () => stored),
    };
    await saveSettings(storage, withSpending);
    expect(JSON.parse(stored)).toMatchObject({
      version: 4,
      settings: withSpending,
    });
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(
      withSpending,
    );
  });

  it('persists canonical loved ones and rejects invalid saved data', async () => {
    const lovedOnes = [
      {
        initials: 'JD',
        relationship: 'friend' as const,
        age: 35,
        ageDate: '2026-12-05',
        meanAge: 90,
        standardDeviation: 8,
      },
    ];
    const value = { ...sample, lovedOnes };
    expect(validateSettings(value, '2026-12-05')).toEqual(value);
    const withPrivateExtra = {
      ...sample,
      lovedOnes: [{ ...lovedOnes[0], name: 'Private Name' }],
    };
    expect(validateSettings(withPrivateExtra, '2026-12-05')?.lovedOnes).toEqual(
      lovedOnes,
    );
    expect(
      validateSettings(
        { ...value, lovedOnes: [{ ...lovedOnes[0], initials: 'Jane Doe' }] },
        '2026-12-05',
      ),
    ).toBeNull();
    expect(
      validateSettings(
        { ...value, lovedOnes: [{ ...lovedOnes[0], ageDate: '2026-12-06' }] },
        '2026-12-05',
      ),
    ).toBeNull();
    expect(
      validateSettings(
        { ...value, lovedOnes: [{ ...lovedOnes[0], meanAge: 34 }] },
        '2026-12-05',
      ),
    ).toBeNull();
    let stored = '';
    const storage = {
      setLocalStorage: vi.fn(async (_key: string, data: string) => {
        stored = data;
        return true;
      }),
      getLocalStorage: vi.fn(async () => stored),
    };
    await saveSettings(storage, value);
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(value);
    await saveSettings(storage, withPrivateExtra as unknown as Settings);
    expect(JSON.parse(stored).settings.lovedOnes[0]).not.toHaveProperty('name');
  });

  it('persists per-person frequency, including explicit unset and legacy omission', async () => {
    const withFrequencies: Settings = {
      ...sample,
      peopleFrequency: 'monthly',
      lovedOnes: [
        {
          initials: 'A',
          relationship: 'friend',
          age: 35,
          ageDate: '2026-12-05',
          frequency: 'daily',
        },
        {
          initials: 'B',
          relationship: 'parent',
          age: 60,
          ageDate: '2026-12-05',
          frequency: null,
        },
        {
          initials: 'C',
          relationship: 'other',
          age: 20,
          ageDate: '2026-12-05',
        },
      ],
    };
    let stored = '';
    const storage = {
      setLocalStorage: vi.fn(async (_key: string, value: string) => {
        stored = value;
        return true;
      }),
      getLocalStorage: vi.fn(async () => stored),
    };
    await saveSettings(storage, withFrequencies);
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(
      withFrequencies,
    );
    expect(
      getLovedOneFrequency(withFrequencies.lovedOnes![0], withFrequencies),
    ).toBe('daily');
    expect(
      getLovedOneFrequency(withFrequencies.lovedOnes![1], withFrequencies),
    ).toBeNull();
    expect(
      getLovedOneFrequency(withFrequencies.lovedOnes![2], withFrequencies),
    ).toBe('monthly');
    expect(isPeopleFrequency('daily')).toBe(true);
    expect(isPeopleFrequency('invalid')).toBe(false);
    expect(PEOPLE_FREQUENCIES[0]).toBe('daily');
    expect(
      validateSettings(
        {
          ...withFrequencies,
          lovedOnes: [
            { ...withFrequencies.lovedOnes![0], frequency: 'yearly' },
          ],
        },
        '2026-12-05',
      ),
    ).toBeNull();
  });

  it('validates and persists optional decimal annual event rates', async () => {
    const lovedOnes = [
      {
        initials: 'P',
        relationship: 'parent' as const,
        age: 60,
        ageDate: '2026-12-05',
        frequency: 'monthly' as const,
        tripsPerYear: 1.5,
        mealsPerYear: 365,
        leisurePerYear: { movies: 1.5, sports: 0 },
      },
    ];
    const value = { ...sample, lovedOnes };
    expect(validateSettings(value, '2026-12-05')).toEqual(value);
    for (const rate of [-0.1, 365.1, Number.NaN, Infinity]) {
      expect(
        validateSettings(
          { ...value, lovedOnes: [{ ...lovedOnes[0], tripsPerYear: rate }] },
          '2026-12-05',
        ),
      ).toBeNull();
    }
    expect(
      validateSettings(
        {
          ...value,
          lovedOnes: [{ ...lovedOnes[0], leisurePerYear: { unsupported: 1 } }],
        },
        '2026-12-05',
      ),
    ).toBeNull();
    for (const rate of [-1, 366, Number.NaN, Infinity]) {
      expect(
        validateSettings(
          {
            ...value,
            lovedOnes: [{ ...lovedOnes[0], leisurePerYear: { movies: rate } }],
          },
          '2026-12-05',
        ),
      ).toBeNull();
    }
    let stored = '';
    const storage = {
      setLocalStorage: vi.fn(async (_key: string, data: string) => {
        stored = data;
        return true;
      }),
      getLocalStorage: vi.fn(async () => stored),
    };
    await saveSettings(storage, value);
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(value);
    expect(
      getLovedOneFrequency(
        { ...lovedOnes[0], tripsPerYear: undefined, mealsPerYear: undefined },
        { ...sample, peopleFrequency: 'weekly' },
      ),
    ).toBe('monthly');
  });

  it('validates and round trips work project durations', async () => {
    expect(DEFAULT_WORK_PROJECT_MONTHS).toEqual([12, 60, 120]);
    expect(MAX_WORK_PROJECT_MONTHS).toBe(1200);
    expect(isWorkProjectMonths([1, 60, 1200])).toBe(true);
    expect(isWorkProjectMonths([1, 60])).toBe(false);
    const sparseDurations = [1, 60, 120];
    delete sparseDurations[1];
    expect(isWorkProjectMonths(sparseDurations)).toBe(false);
    expect(isWorkProjectMonths([1, 60, 1201])).toBe(false);
    const value = { ...sample, workProjectMonths: [6, 18, 36] };
    expect(validateSettings(value, '2026-12-05')).toEqual(value);
    let stored = '';
    const storage = {
      setLocalStorage: vi.fn(async (_key: string, data: string) => {
        stored = data;
        return true;
      }),
      getLocalStorage: vi.fn(async () => stored),
    };
    await saveSettings(storage, value);
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(value);
  });

  it('loads v4 records without the optional loved ones field', async () => {
    const storage = {
      getLocalStorage: vi.fn(async () =>
        JSON.stringify({ version: 4, settings: sample }),
      ),
    };
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(sample);
  });

  it('migrates v1 birth date and language without writing the migration', async () => {
    const storage = {
      getLocalStorage: vi.fn(async () =>
        JSON.stringify({
          version: 1,
          settings: {
            ...sample,
            lifespan: 90,
            items: ['days'],
            spring: { month: 3, day: 1 },
          },
        }),
      ),
      setLocalStorage: vi.fn(async () => true),
    };
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual({
      birthDate: sample.birthDate,
      language: 'en',
      peopleHoursPerWeek: null,
      workHoursPerWeek: null,
      workEndAge: null,
      finance: null,
    });
    expect(storage.setLocalStorage).not.toHaveBeenCalled();
  });

  it('migrates v2 finance while requiring explicit return review', async () => {
    const storage = {
      getLocalStorage: vi.fn(async () =>
        JSON.stringify({ version: 2, settings: sample }),
      ),
      setLocalStorage: vi.fn(async () => true),
    };
    await expect(loadSettings(storage, '2026-12-05')).resolves.toMatchObject({
      finance: sample.finance,
      currency: 'JPY',
      financeRequiresReturnReview: true,
    });
    expect(storage.setLocalStorage).not.toHaveBeenCalled();
  });

  it('migrates v3 finance to JPY without adding the v2 review gate', async () => {
    const storage = {
      getLocalStorage: vi.fn(async () =>
        JSON.stringify({ version: 3, settings: sample }),
      ),
    };
    await expect(loadSettings(storage, '2026-12-05')).resolves.toMatchObject({
      finance: sample.finance,
      currency: 'JPY',
    });
    await expect(
      loadSettings(storage, '2026-12-05'),
    ).resolves.not.toHaveProperty('financeRequiresReturnReview');
  });

  it('migrates legacy numeric people hours provisionally and honors explicit unset', () => {
    const legacy = validateSettings({ ...sample }, '2026-12-05')!;
    expect(legacy).not.toHaveProperty('peopleFrequency');
    expect(getPeopleFrequency(legacy)).toBe('weekly');
    expect(getPeopleFrequency({ ...legacy, peopleHoursPerWeek: 0 })).toBe(
      'none',
    );
    expect(getPeopleFrequency({ ...legacy, peopleFrequency: null })).toBeNull();
    expect(
      validateSettings({ ...sample, peopleFrequency: null }, '2026-12-05')
        ?.peopleFrequency,
    ).toBeNull();
  });

  it('does not combine new people frequency with work hours, but retains legacy combined validation', () => {
    expect(
      validateSettings(
        { ...sample, peopleHoursPerWeek: 130, workHoursPerWeek: 40 },
        '2026-12-05',
      ),
    ).toBeNull();
    expect(
      validateSettings(
        {
          ...sample,
          peopleFrequency: 'weekly',
          peopleHoursPerWeek: 130,
          workHoursPerWeek: 40,
        },
        '2026-12-05',
      ),
    ).not.toBeNull();
  });

  it('returns null for malformed records and propagates storage read errors', async () => {
    await expect(
      loadSettings(
        { getLocalStorage: vi.fn(async () => '{bad') },
        '2026-12-05',
      ),
    ).resolves.toBeNull();
    const failed = {
      getLocalStorage: vi.fn(async () => {
        throw new Error('offline');
      }),
    };
    await expect(loadSettings(failed, '2026-12-05')).rejects.toThrow('offline');
  });

  it('preserves false save results and rejects invalid settings', async () => {
    await expect(
      saveSettings({ setLocalStorage: vi.fn(async () => false) }, sample),
    ).rejects.toThrow('could not be saved');
    expect(
      validateSettings({ ...sample, peopleHoursPerWeek: 130 }, '2026-12-05'),
    ).toBeNull();
    expect(
      validateSettings({ ...sample, workEndAge: 121 }, '2026-12-05'),
    ).toBeNull();
    expect(
      validateSettings({ ...sample, currency: 'ZZZ' }, '2026-12-05'),
    ).toBeNull();
    expect(
      validateSettings(
        { ...sample, finance: { ...sample.finance!, bands: [] } },
        '2026-12-05',
      ),
    ).toBeNull();
  });
});

describe('default language', () => {
  it('selects Japanese for Japanese locales and English otherwise', () => {
    expect(defaultLanguage('ja-JP')).toBe('ja');
    expect(defaultLanguage('en-US')).toBe('en');
  });
});

it('uses 40 as the provisional default starting age', () => {
  expect(DEFAULT_STARTING_AGE).toBe(40);
});

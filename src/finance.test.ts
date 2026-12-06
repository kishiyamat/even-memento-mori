import { describe, expect, it } from 'vitest';
import {
  isFinanceSettings,
  getPlannedSpending,
  MAX_FINANCE_YEN,
  MAX_PROJECTION_AGE,
  monthlyDebtPayment,
  projectFinance,
  getSpendingPurpose,
  SPENDING_PURPOSES,
  type FinanceSettings,
} from './finance';

const settings = (
  overrides: Partial<FinanceSettings> = {},
): FinanceSettings => ({
  assets: 100_000,
  annualReturnPct: 0,
  inflationPct: 0,
  bands: [{ fromAge: 0, annualInflow: 0, annualOutflow: 0 }],
  ...overrides,
});

describe('isFinanceSettings', () => {
  it('accepts unordered age bands and validates them without mutation', () => {
    const input = settings({
      bands: [
        { fromAge: 40, annualInflow: 2_000, annualOutflow: 1_000 },
        { fromAge: 20, annualInflow: 1_000, annualOutflow: 0 },
      ],
    });
    const before = structuredClone(input);
    expect(isFinanceSettings(input)).toBe(true);
    expect(input).toEqual(before);
  });

  it.each([
    { assets: -1 },
    { assets: MAX_FINANCE_YEN + 1 },
    { assets: 1.5 },
    { annualLaborIncome: -1 },
    { annualLaborIncome: MAX_FINANCE_YEN + 1 },
    { annualLaborIncome: 1.5 },
    { annualReturnPct: -99.01 },
    { annualReturnPct: 100.01 },
    { inflationPct: -99.01 },
    { parentSpending: { age: 121, amount: 1 } },
    { inheritance: { age: 20.5, amount: 1 } },
    { inheritance: { age: 20, amount: 0 } },
    { parentSpending: { age: 20, amount: MAX_FINANCE_YEN + 1 } },
    { spending: [{ age: 20, amount: 1, recipient: 'sibling' }] },
    { spending: [{ age: 20, amount: 0, recipient: 'parent' }] },
    { spending: [{ age: 20, amount: 1 }] },
    { spending: [{ age: 20, amount: 1, purpose: 'gift' }] },
    { spending: [{ age: 20, amount: 1, purpose: 'others', daysTogether: 3 }] },
    {
      spending: [
        {
          age: 20,
          amount: 1,
          purpose: 'others',
          withPerson: { initials: 'AB', relationship: 'sibling' },
        },
      ],
    },
    { pension: { startAge: 121, annualAmount: 1 } },
    { pension: { startAge: 65, annualAmount: -1 } },
    { debts: [{ principal: 0, annualRatePct: 0, remainingMonths: 12 }] },
    { debts: [{ principal: 1, annualRatePct: 100.1, remainingMonths: 12 }] },
    { debts: [{ principal: 1, annualRatePct: 1, remainingMonths: 0 }] },
    { debts: [{ principal: 1, annualRatePct: 1, remainingMonths: 1441 }] },
    { debts: [{ principal: 1, annualRatePct: 1, remainingMonths: 1.5 }] },
    { spending: [{ age: 20, amount: 1, purpose: 'self', label: '  Item' }] },
    {
      bands: [
        {
          fromAge: 0,
          annualInflow: 0,
          annualOutflow: 10,
          spendingBreakdown: { living: 5, self: 0, others: 0 },
        },
      ],
    },
    {
      bands: [
        { fromAge: 30, annualInflow: 0, annualOutflow: 0 },
        { fromAge: 30, annualInflow: 0, annualOutflow: 0 },
      ],
    },
    { bands: [{ fromAge: 0.5, annualInflow: 0, annualOutflow: 0 }] },
    {
      bands: [
        {
          fromAge: 0,
          annualInflow: Number.MAX_SAFE_INTEGER + 1,
          annualOutflow: 0,
        },
      ],
    },
  ])('rejects invalid finance settings %#', (override) => {
    expect(isFinanceSettings({ ...settings(), ...override } as unknown)).toBe(
      false,
    );
  });
});

describe('projectFinance', () => {
  it('exports the purpose taxonomy and maps legacy recipients to others', () => {
    expect(SPENDING_PURPOSES).toEqual(['living', 'self', 'others']);
    expect(
      getSpendingPurpose({ age: 40, amount: 1, recipient: 'parent' }),
    ).toBe('others');
    expect(getSpendingPurpose({ age: 40, amount: 1, purpose: 'self' })).toBe(
      'self',
    );
  });

  it('accepts trimmed spending labels and preserves legacy purpose fields', () => {
    const entry = {
      age: 41,
      amount: 10,
      recipient: 'parent' as const,
      purpose: 'others' as const,
      label: 'Care',
    };
    expect(isFinanceSettings(settings({ spending: [entry] }))).toBe(true);
    expect(getPlannedSpending(settings({ spending: [entry] }))).toEqual([
      entry,
    ]);
  });

  it('calculates level monthly payments at zero and positive rates', () => {
    expect(
      monthlyDebtPayment({
        principal: 1_200_000,
        annualRatePct: 0,
        remainingMonths: 12,
      }),
    ).toBe(100_000);
    expect(
      monthlyDebtPayment({
        principal: 1_200_000,
        annualRatePct: 12,
        remainingMonths: 12,
      }),
    ).toBeCloseTo(106_618.55, 1);
  });

  it('projects zero rate principal, annual installments, and a final payoff once', () => {
    const result = projectFinance(
      settings({
        assets: 2_000_000,
        debts: [
          { principal: 1_200_000, annualRatePct: 0, remainingMonths: 24 },
        ],
      }),
      50,
      52,
    );
    expect(result.debtBalances).toEqual([1_200_000, 600_000, 0]);
    expect(result.periods.map((period) => period.debtPayment)).toEqual([
      600_000, 600_000,
    ]);
    expect(result.points.map((point) => point.balance)).toEqual([
      2_000_000, 1_400_000, 800_000,
    ]);
  });

  it('aggregates multiple loans and includes interest in cash payments', () => {
    const result = projectFinance(
      settings({
        debts: [
          { principal: 1_200_000, annualRatePct: 0, remainingMonths: 24 },
          { principal: 120_000, annualRatePct: 12, remainingMonths: 12 },
        ],
      }),
      50,
      51,
    );
    expect(result.debtBalances?.[0]).toBe(1_320_000);
    expect(result.debtBalances?.[1]).toBe(600_000);
    expect(result.periods[0].debtPayment).toBeCloseTo(
      600_000 + 10_661.855 * 12,
      0,
    );
    expect(result.points[1].balance).toBeCloseTo(
      100_000 - (600_000 + 10_661.855 * 12),
      0,
    );
  });

  it('keeps legacy projection shapes when there are no debts', () => {
    const result = projectFinance(settings(), 50, 51);
    expect(result).not.toHaveProperty('debtBalances');
    expect(result.periods[0]).not.toHaveProperty('debtPayment');
  });

  it('adds recurring pension income independently of retirement and prorates periods', () => {
    const result = projectFinance(
      settings({
        assets: 0,
        annualLaborIncome: 100,
        pension: { startAge: 40, annualAmount: 1_200 },
        bands: [
          {
            fromAge: 0,
            annualInflow: 50,
            annualOutflow: 20,
            spendingBreakdown: { living: 10, self: 5, others: 5 },
          },
        ],
      }),
      39.5,
      41,
      { workEndAge: 40 },
    );
    expect(
      result.periods.map(({ pensionIncome, otherNetFlow, laborIncome }) => ({
        pensionIncome,
        otherNetFlow,
        laborIncome,
      })),
    ).toEqual([
      { pensionIncome: 0, otherNetFlow: 15, laborIncome: 50 },
      { pensionIncome: 1_200, otherNetFlow: 30, laborIncome: 0 },
    ]);
  });

  it('splits fractional pension start ages and includes already-started pension', () => {
    const fractional = projectFinance(
      settings({ pension: { startAge: 40.25, annualAmount: 400 } }),
      40,
      41,
    );
    expect(
      fractional.periods.map((period) => [
        period.startAge,
        period.endAge,
        period.pensionIncome,
        period.otherNetFlow,
      ]),
    ).toEqual([
      [40, 40.25, 0, 0],
      [40.25, 41, 300, 0],
    ]);

    const futureReset = projectFinance(
      settings({ pension: { startAge: 60, annualAmount: 1_000 } }),
      65,
      66,
    );
    expect(futureReset.periods[0].pensionIncome).toBe(1_000);
  });
  it('reports labor, band flows, and investment gain separately by period', () => {
    const result = projectFinance(
      settings({
        assets: 1_000,
        annualReturnPct: -10,
        annualLaborIncome: 12_000,
        bands: [{ fromAge: 0, annualInflow: 2_000, annualOutflow: 500 }],
      }),
      64.5,
      66,
      { workEndAge: 65 },
    );
    expect(result.periods[0]).toMatchObject({
      startAge: 64.5,
      endAge: 65,
      laborIncome: 6_000,
      otherNetFlow: 750,
    });
    expect(result.periods[0].investmentGain).toBeCloseTo(
      1_000 * 0.9 ** 0.5 - 1_000,
    );
    expect(result.periods[1]).toMatchObject({
      startAge: 65,
      endAge: 66,
      laborIncome: 0,
      otherNetFlow: 1_500,
    });
    expect(result.points).toHaveLength(result.periods.length + 1);
  });

  it('does not project labor when cutoff is absent and handles short horizons', () => {
    expect(
      projectFinance(settings({ annualLaborIncome: 100 }), 40, 40.5).periods[0]
        .laborIncome,
    ).toBe(0);
    expect(
      projectFinance(settings({ annualLaborIncome: 100 }), 65, 70, {
        workEndAge: 65,
      }).periods.every((period) => period.laborIncome === 0),
    ).toBe(true);
  });

  it('supports each recipient and sums same-age spending without duplication', () => {
    const spending: FinanceSettings['spending'] = [
      { age: 41, amount: 10, recipient: 'parent' },
      { age: 41, amount: 20, recipient: 'child' },
      { age: 42, amount: 30, recipient: 'partner' },
      { age: 43, amount: 40, recipient: 'friend' },
    ] as const;
    const result = projectFinance(settings({ assets: 200, spending }), 40, 44);
    expect(result.points.map((point) => point.balance)).toEqual([
      200, 170, 140, 100, 100,
    ]);
  });

  it('keeps planned spending independent from inheritance and prefers it to legacy data', () => {
    const input = settings({
      assets: 100,
      spending: [{ age: 41, amount: 75, recipient: 'friend' }],
      parentSpending: { age: 41, amount: 10 },
      inheritance: { age: 42, amount: 1_000_000 },
    });
    expect(getPlannedSpending(input)).toEqual(input.spending);
    expect(projectFinance(input, 40, 42).endBalance).toBe(25);
    expect(
      projectFinance(input, 40, 42, { includeInheritance: true }).endBalance,
    ).toBe(1_000_025);
  });

  it('accepts no inheritance and small inheritance without limiting spending', () => {
    const input = settings({
      assets: 100,
      spending: [{ age: 41, amount: 150, recipient: 'partner' }],
      inheritance: { age: 42, amount: 20 },
    });
    expect(projectFinance(input, 40, 42).firstShortfallAge).toBe(41);
    expect(
      projectFinance(input, 40, 42, { includeInheritance: true }).endBalance,
    ).toBe(-30);
  });

  it('maps the legacy parent event unless spending is explicitly present', () => {
    const legacy = settings({ parentSpending: { age: 41, amount: 25 } });
    expect(getPlannedSpending(legacy)).toEqual([
      { age: 41, amount: 25, recipient: 'parent' },
    ]);
    expect(getPlannedSpending({ ...legacy, spending: [] })).toEqual([]);
    expect(projectFinance(legacy, 40, 42).endBalance).toBe(99_975);
  });
  it('keeps a zero-rate, zero-flow asset unchanged at each birthday', () => {
    const result = projectFinance(settings(), 40, 43);
    expect(result.points).toEqual([
      { age: 40, balance: 100_000 },
      { age: 41, balance: 100_000 },
      { age: 42, balance: 100_000 },
      { age: 43, balance: 100_000 },
    ]);
    expect(result.endBalance).toBe(100_000);
    expect(result.firstShortfallAge).toBeNull();
  });

  it('applies the annual real return and inflation factor', () => {
    const result = projectFinance(
      settings({ assets: 1_000, annualReturnPct: 6, inflationPct: 2 }),
      40,
      42,
    );
    expect(result.endBalance).toBeCloseTo(1_000 * (1.06 / 1.02) ** 2);
  });

  it('prorates fractional intervals and applies cash flows at interval end', () => {
    const result = projectFinance(
      settings({
        assets: 10_000,
        bands: [{ fromAge: 0, annualInflow: 1_000, annualOutflow: 400 }],
      }),
      40.5,
      42,
    );
    expect(result.points).toEqual([
      { age: 40.5, balance: 10_000 },
      { age: 41, balance: 10_300 },
      { age: 42, balance: 10_900 },
    ]);
  });

  it('sorts bands locally and changes the applicable flow at the threshold age', () => {
    const input = settings({
      bands: [
        { fromAge: 42, annualInflow: 10, annualOutflow: 0 },
        { fromAge: 40, annualInflow: 0, annualOutflow: 5 },
      ],
    });
    const result = projectFinance(input, 40, 43);
    expect(result.points.map((point) => point.balance)).toEqual([
      100_000, 99_995, 99_990, 100_000,
    ]);
    expect(input.bands[0].fromAge).toBe(42);
  });

  it('carries shortfall at zero interest and permits later recovery', () => {
    const result = projectFinance(
      settings({
        assets: 100,
        bands: [
          { fromAge: 0, annualInflow: 0, annualOutflow: 200 },
          { fromAge: 41, annualInflow: 300, annualOutflow: 0 },
        ],
      }),
      40,
      42,
    );
    expect(result.points.map((point) => point.balance)).toEqual([
      100, -100, 200,
    ]);
    expect(result.firstShortfallAge).toBe(41);
  });

  it('does not apply interest to a negative balance', () => {
    const result = projectFinance(
      settings({
        assets: 10,
        annualReturnPct: 100,
        bands: [{ fromAge: 0, annualInflow: 0, annualOutflow: 20 }],
      }),
      40,
      42,
    );
    expect(result.points.map((point) => point.balance)).toEqual([10, 0, -20]);
  });

  it('returns the current balance as the only point when already at the horizon', () => {
    expect(projectFinance(settings(), 84.13, 84.13)).toEqual({
      points: [{ age: 84.13, balance: 100_000 }],
      periods: [],
      endBalance: 100_000,
      firstShortfallAge: null,
    });
    expect(projectFinance(settings(), 85, 84.13).points).toHaveLength(1);
    expect(projectFinance(settings(), 130, 84.13)).toEqual({
      points: [{ age: 130, balance: 100_000 }],
      periods: [],
      endBalance: 100_000,
      firstShortfallAge: null,
    });
  });

  it('applies parent spending and inheritance today in order with one point', () => {
    const result = projectFinance(
      settings({
        assets: 50,
        parentSpending: { age: 40, amount: 80 },
        inheritance: { age: 40, amount: 100 },
      }),
      40,
      41,
      { includeInheritance: true },
    );
    expect(result.points).toEqual([
      { age: 40, balance: 70 },
      { age: 41, balance: 70 },
    ]);
    expect(result.firstShortfallAge).toBe(40);
  });

  it('ignores past events, maps the current integer boundary to today, and includes the horizon', () => {
    const result = projectFinance(
      settings({
        assets: 100,
        parentSpending: { age: 39, amount: 50 },
        inheritance: { age: 42, amount: 25 },
      }),
      40,
      42,
      { includeInheritance: true },
    );
    expect(result.points).toEqual([
      { age: 40, balance: 100 },
      { age: 41, balance: 100 },
      { age: 42, balance: 125 },
    ]);
  });

  it('uses the floor age as today for a fractional current age', () => {
    const result = projectFinance(
      settings({ assets: 100, parentSpending: { age: 40, amount: 20 } }),
      40.5,
      41,
    );
    expect(result.points).toEqual([
      { age: 40.5, balance: 80 },
      { age: 41, balance: 80 },
    ]);
  });

  it('does not apply events when already past the horizon within its integer age', () => {
    const input = settings({
      assets: 100,
      parentSpending: { age: 84, amount: 50 },
      inheritance: { age: 84, amount: 500 },
    });
    expect(
      projectFinance(input, 84.2, 84.13, { includeInheritance: true }),
    ).toEqual({
      points: [{ age: 84.2, balance: 100 }],
      periods: [],
      endBalance: 100,
      firstShortfallAge: null,
    });
  });

  it('accepts the highest bounded annual growth multiplier over the supported horizon', () => {
    const maxGrowth = settings({
      assets: MAX_FINANCE_YEN,
      annualReturnPct: 100,
      inflationPct: -99,
    });
    expect(isFinanceSettings(maxGrowth)).toBe(true);
    expect(
      Number.isFinite(projectFinance(maxGrowth, 0, 84.13).endBalance),
    ).toBe(true);
  });

  it('rejects ages outside the supported range', () => {
    expect(() => projectFinance(settings(), 0, MAX_PROJECTION_AGE + 1)).toThrow(
      RangeError,
    );
    expect(() => projectFinance(settings(), -1, 80)).toThrow(RangeError);
  });
});

import { describe, expect, it } from 'vitest';
import { parseDraft, type Draft } from './phone-draft';

const draft = (): Draft => ({
  age: '40',
  peopleFrequency: '',
  workHours: '',
  workEndAge: '',
  annualLaborIncome: '',
  assets: '1000000',
  returnPct: '4',
  inflation: '',
  annualSpending: '',
  splitEnabled: false,
  spendingLiving: '',
  spendingSelf: '',
  spendingOthers: '',
  otherIncome: '',
  pensionStartAge: '',
  pensionAmount: '',
  bands: [{ fromAge: '', annualInflow: '', annualOutflow: '' }],
  currency: 'JPY',
  spending: [],
  inheritanceAge: '',
  inheritanceAmount: '',
  lovedOnes: [],
});

describe('finance draft parsing', () => {
  it('round trips after-tax labor income while leaving the optional work age unset', () => {
    const value = draft();
    value.annualLaborIncome = '1,000,000';
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.finance.annualLaborIncome).toBe(1_000_000);
    expect(parsed.financeIssue).toBeNull();
    expect(parsed.financeComplete).toBe(true);
    expect(value.workEndAge).toBe('');
  });

  it('uses zero placeholders for blank inflation and net flow', () => {
    const parsed = parseDraft(draft(), '4', '2026-01-01');
    expect(parsed.finance.inflationPct).toBe(0);
    expect(parsed.finance.bands[0]).toEqual({
      fromAge: 0,
      annualInflow: 0,
      annualOutflow: 0,
    });
    expect(parsed.financeIssue).toBeNull();
  });

  it('keeps annual spending and other income independent in every band', () => {
    const value = draft();
    value.annualSpending = '1200000';
    value.otherIncome = '300000';
    value.bands = [
      { fromAge: '70', annualInflow: '500000', annualOutflow: '1800000' },
      { fromAge: '85', annualInflow: '200000', annualOutflow: '900000' },
    ];
    const { finance } = parseDraft(value, '4', '2026-01-01');
    expect(finance.bands).toEqual([
      { fromAge: 0, annualInflow: 300000, annualOutflow: 1200000 },
      { fromAge: 70, annualInflow: 500000, annualOutflow: 1800000 },
      { fromAge: 85, annualInflow: 200000, annualOutflow: 900000 },
    ]);
  });

  it('rejects negative annual spending and other income separately', () => {
    const value = draft();
    value.annualSpending = '-1';
    expect(parseDraft(value, '4', '2026-01-01').financeIssue).toBe(
      'annualSpending',
    );
    value.annualSpending = '';
    value.otherIncome = '-1';
    expect(parseDraft(value, '4', '2026-01-01').financeIssue).toBe(
      'otherIncome',
    );
  });

  it('accepts a selected age with a blank optional amount and reports invalid finance fields', () => {
    const value = draft();
    value.bands[0].fromAge = '65';
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.finance.bands[1]).toEqual({
      fromAge: 65,
      annualInflow: 0,
      annualOutflow: 0,
    });
    value.inflation = '-100';
    expect(parseDraft(value, '4', '2026-01-01').financeIssue).toBe('inflation');
    value.inflation = '';
    value.assets = 'bad';
    expect(parseDraft(value, '4', '2026-01-01').financeIssue).toBe('assets');
  });

  it('rejects supplemental age zero and amounts without an age', () => {
    const value = draft();
    value.bands[0] = { fromAge: '0', annualInflow: '', annualOutflow: '' };
    expect(parseDraft(value, '4', '2026-01-01').financeIssue).toBe('bands');
    value.bands[0] = { fromAge: '', annualInflow: '2500', annualOutflow: '' };
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.financeIssue).toBe('bands');
    expect(parsed.finance.bands).toHaveLength(1);
  });

  it('uses a valid spending split as the base annual outflow', () => {
    const value = draft();
    value.annualSpending = '999';
    value.splitEnabled = true;
    value.spendingLiving = '1200000';
    value.spendingSelf = '';
    value.spendingOthers = '300000';
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.financeIssue).toBeNull();
    expect(parsed.finance.bands[0].annualOutflow).toBe(1_500_000);
    expect(parsed.finance.bands[0].spendingBreakdown).toEqual({
      living: 1_200_000,
      self: 0,
      others: 300_000,
    });
  });

  it('preserves unsplit annual spending when enabled split fields are all blank', () => {
    const value = draft();
    value.annualSpending = '850000';
    value.splitEnabled = true;
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.financeIssue).toBeNull();
    expect(parsed.finance.bands[0].annualOutflow).toBe(850_000);
    expect(parsed.finance.bands[0].spendingBreakdown).toBeUndefined();
  });

  it('requires complete pension details when either field is set', () => {
    const value = draft();
    value.pensionAmount = '900000';
    expect(parseDraft(value, '4', '2026-01-01').financeIssue).toBe('pension');
    value.pensionStartAge = '65';
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.financeIssue).toBeNull();
    expect(parsed.finance.pension).toEqual({
      startAge: 65,
      annualAmount: 900_000,
    });
  });

  it('accepts purpose spending without recipient and snapshots person key and days', () => {
    const value = draft();
    value.spending = [
      {
        recipient: '',
        purpose: 'self',
        person: 'KT|parent',
        daysTogether: '14',
        age: '60',
        amount: '250000',
      },
    ];
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.invalidSpendingRow).toBe(-1);
    expect(parsed.finance.spending).toEqual([
      {
        age: 60,
        amount: 250_000,
        purpose: 'self',
        withPerson: { initials: 'KT', relationship: 'parent' },
        daysTogether: 14,
      },
    ]);
  });

  it('rejects incomplete one-time rows and ignores blank rows or default purpose only', () => {
    const value = draft();
    value.spending = [
      {
        recipient: '',
        purpose: 'self',
        person: '',
        daysTogether: '',
        age: '',
        amount: '',
      },
    ];
    expect(parseDraft(value, '4', '2026-01-01').invalidSpendingRow).toBe(0);
    value.spending = [
      {
        recipient: '',
        purpose: 'living',
        person: '',
        daysTogether: '',
        age: '',
        amount: '',
      },
    ];
    expect(parseDraft(value, '4', '2026-01-01').invalidSpendingRow).toBe(-1);
  });
});

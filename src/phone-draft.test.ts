import { describe, expect, it } from 'vitest';
import {
  annualRateDraft,
  invalidWorkProjectIndex,
  lovedOneDraft,
  parseDraft,
  parseWorkProjectMonths,
  type Draft,
} from './phone-draft';

const draft = (): Draft => ({
  workEndAge: '',
  workProjectMonths: ['12', '60', '120'],
  workProjectUnits: ['years', 'years', 'years'],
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
  debts: [],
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

  it('keeps blank event rates unset and stores zero as an explicit rate', () => {
    const value = draft();
    value.lovedOnes = [
      {
        initials: 'AB',
        relationship: 'friend',
        frequency: null,
        tripsPerYear: annualRateDraft(0),
        mealsPerYear: annualRateDraft(),
        leisurePerYear: {},
        age: '30',
        meanAge: '',
        standardDeviation: '',
        sourceAge: 30,
        sourceAgeDate: '2020-01-01',
        displayedAge: '30',
      },
    ];
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.invalidPersonField).toBeNull();
    expect(parsed.lovedOnes[0]).toMatchObject({
      tripsPerYear: 0,
      frequency: null,
    });
    expect(parsed.lovedOnes[0]).not.toHaveProperty('mealsPerYear');
  });

  it('preserves absent and null legacy frequency values when drafting a loved one', () => {
    const base = {
      initials: 'AB',
      relationship: 'friend' as const,
      age: 30,
      ageDate: '2020-01-01',
    };
    expect(lovedOneDraft(base, '2026-01-01')).not.toHaveProperty('frequency');
    expect(
      lovedOneDraft({ ...base, frequency: null }, '2026-01-01').frequency,
    ).toBeNull();
  });

  it('rejects event rates outside 0 to 365 and reports the offending field', () => {
    const value = draft();
    value.lovedOnes = [
      {
        initials: 'AB',
        relationship: 'friend',
        tripsPerYear: { preset: 'custom', customValue: '365.1' },
        mealsPerYear: annualRateDraft(),
        leisurePerYear: {},
        age: '30',
        meanAge: '',
        standardDeviation: '',
        sourceAge: 30,
        sourceAgeDate: '2020-01-01',
        displayedAge: '30',
      },
    ];
    expect(parseDraft(value, '4', '2026-01-01').invalidPersonField).toBe(
      'personTripsPerYear',
    );
    value.lovedOnes[0].tripsPerYear = {
      preset: 'custom',
      customValue: '-0.1',
    };
    expect(parseDraft(value, '4', '2026-01-01').invalidPersonField).toBe(
      'personTripsPerYear',
    );
  });

  it('preserves custom annual rates and omits unchosen leisure types', () => {
    const value = draft();
    value.lovedOnes = [
      {
        initials: 'AB',
        relationship: 'friend',
        tripsPerYear: annualRateDraft(0.5),
        mealsPerYear: annualRateDraft(12),
        leisurePerYear: {
          movies: { preset: 'custom', customValue: '3.25' },
        },
        age: '30',
        meanAge: '',
        standardDeviation: '',
        sourceAge: 30,
        sourceAgeDate: '2020-01-01',
        displayedAge: '30',
      },
    ];
    const person = parseDraft(value, '4', '2026-01-01').lovedOnes[0];
    expect(person.tripsPerYear).toBe(0.5);
    expect(person.mealsPerYear).toBe(12);
    expect(person.leisurePerYear).toEqual({ movies: 3.25 });
  });

  it('requires a value for Custom and accepts month durations from 1 to 1,200', () => {
    const value = draft();
    value.lovedOnes = [
      {
        initials: 'AB',
        relationship: 'friend',
        tripsPerYear: { preset: 'custom', customValue: '' },
        mealsPerYear: annualRateDraft(),
        leisurePerYear: {},
        age: '30',
        meanAge: '',
        standardDeviation: '',
        sourceAge: 30,
        sourceAgeDate: '2020-01-01',
        displayedAge: '30',
      },
    ];
    expect(parseDraft(value, '4', '2026-01-01').invalidPersonField).toBe(
      'personTripsPerYear',
    );
    expect(parseWorkProjectMonths(value)).toEqual([12, 60, 120]);
    value.workProjectMonths[0] = '0';
    expect(parseWorkProjectMonths(value)).toBeNull();
    expect(invalidWorkProjectIndex(value)).toBe(0);
    value.workProjectMonths[0] = '1201';
    expect(parseWorkProjectMonths(value)).toBeNull();
    expect(invalidWorkProjectIndex(value)).toBe(0);
    value.workProjectMonths[0] = '18';
    expect(parseWorkProjectMonths(value)).toEqual([18, 60, 120]);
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
        label: 'Trip',
      },
    ];
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.invalidSpendingRow).toBe(-1);
    expect(parsed.finance.spending).toEqual([
      {
        age: 60,
        amount: 250_000,
        label: 'Trip',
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
        label: '',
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
        label: '',
      },
    ];
    expect(parseDraft(value, '4', '2026-01-01').invalidSpendingRow).toBe(-1);
  });

  it('parses a named planned expense and ignores an entirely empty debt row', () => {
    const value = draft();
    value.spending = [
      {
        recipient: 'parent',
        purpose: '',
        person: '',
        daysTogether: '',
        age: '70',
        amount: '250000',
        label: 'Home renovation',
      },
    ];
    value.debts = [
      { label: '', principal: '', annualRatePct: '', remainingMonths: '' },
    ];
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.finance.spending?.[0].label).toBe('Home renovation');
    expect(parsed.finance.debts).toBeUndefined();
    expect(parsed.invalidDebtRow).toBe(-1);
    expect(parsed.invalidDebtField).toBeNull();
  });

  it('parses debts and identifies the first invalid debt field', () => {
    const value = draft();
    value.debts = [
      {
        label: 'Mortgage',
        principal: '12,000,000',
        annualRatePct: '1.2',
        remainingMonths: '240',
      },
      { label: '', principal: '100', annualRatePct: '', remainingMonths: '12' },
    ];
    const parsed = parseDraft(value, '4', '2026-01-01');
    expect(parsed.finance.debts).toEqual([
      {
        label: 'Mortgage',
        principal: 12_000_000,
        annualRatePct: 1.2,
        remainingMonths: 240,
      },
    ]);
    expect(parsed.invalidDebtRow).toBe(1);
    expect(parsed.invalidDebtField).toBe('debtRate');
    expect(parsed.financeIssue).toBe('debts');
    expect(parsed.financeComplete).toBe(false);
  });

  it('rejects debt labels over 40 characters and invalid principal, rate, or term', () => {
    const value = draft();
    const row = {
      label: '',
      principal: '1',
      annualRatePct: '0',
      remainingMonths: '1',
    };
    value.debts = [{ ...row, label: 'x'.repeat(41) }];
    expect(parseDraft(value, '4', '2026-01-01').invalidDebtField).toBe(
      'debtLabel',
    );
    value.debts = [{ ...row, principal: '0' }];
    expect(parseDraft(value, '4', '2026-01-01').invalidDebtField).toBe(
      'debtPrincipal',
    );
    value.debts = [{ ...row, annualRatePct: '100.1' }];
    expect(parseDraft(value, '4', '2026-01-01').invalidDebtField).toBe(
      'debtRate',
    );
    value.debts = [{ ...row, remainingMonths: '1441' }];
    expect(parseDraft(value, '4', '2026-01-01').invalidDebtField).toBe(
      'debtTerm',
    );
  });
});

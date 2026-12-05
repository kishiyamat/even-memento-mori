import {
  MAX_FINANCE_YEN,
  MAX_PROJECTION_AGE,
  SPENDING_RECIPIENTS,
  type PlannedSpending,
  type SpendingRecipient,
  type FinanceSettings,
} from './finance';
import {
  getLovedOneFrequency,
  type LovedOne,
  type PeopleFrequency,
  type Settings,
} from './settings';
import {
  getLovedOneAssumptions,
  LOVED_ONE_RELATIONS,
  normalizeInitials,
} from './loved-ones';
import { parseAmountDraft } from './amount';

export type DraftBand = {
  fromAge: string;
  annualInflow: string;
  annualOutflow: string;
};
export type Draft = {
  age: string;
  peopleFrequency: string;
  workHours: string;
  workEndAge: string;
  assets: string;
  returnPct: string;
  inflation: string;
  netFlow: string;
  bands: DraftBand[];
  currency: string;
  spending: {
    recipient: SpendingRecipient | '';
    age: string;
    amount: string;
  }[];
  inheritanceAge: string;
  inheritanceAmount: string;
  lovedOnes: {
    initials: string;
    relationship: string;
    frequency: PeopleFrequency | '';
    age: string;
    meanAge: string;
    standardDeviation: string;
    sourceAge: number | null;
    sourceAgeDate: string | null;
    displayedAge: string;
  }[];
};

export type ParsedDraft = {
  finance: FinanceSettings;
  financeComplete: boolean;
  invalidLovedOne: number;
  invalidPersonField: string | null;
  invalidSpendingRow: number;
  lovedOnes: LovedOne[];
  inheritance: { age: number; amount: number } | null | undefined;
};
export function lovedOneDraft(
  person: LovedOne,
  today: string,
  settings?: Settings,
): Draft['lovedOnes'][number] {
  const age = String(getLovedOneAssumptions(person, today).age);
  return {
    initials: person.initials,
    relationship: person.relationship,
    frequency: settings
      ? (getLovedOneFrequency(person, settings) ?? '')
      : (person.frequency ?? ''),
    age,
    displayedAge: age,
    sourceAge: person.age,
    sourceAgeDate: person.ageDate,
    meanAge: person.meanAge?.toString() ?? '',
    standardDeviation: person.standardDeviation?.toString() ?? '',
  };
}
export function lovedOneInvalidField(
  person?: Draft['lovedOnes'][number],
): string | null {
  if (!person) return null;
  if (!normalizeInitials(person.initials)) return 'personInitials';
  if (!LOVED_ONE_RELATIONS.some((relation) => relation === person.relationship))
    return 'personRelation';
  const age =
    person.age === person.displayedAge && person.sourceAge !== null
      ? person.sourceAge
      : Number(person.age);
  if (
    !person.age.trim() ||
    !Number.isInteger(age) ||
    age < 0 ||
    age > MAX_PROJECTION_AGE
  )
    return 'personAge';
  const mean = nullable(person.meanAge);
  if (mean !== null && (!Number.isFinite(mean) || mean < age || mean > 150))
    return 'personMean';
  const deviation = nullable(person.standardDeviation);
  if (
    deviation !== null &&
    (!Number.isFinite(deviation) || deviation < 0 || deviation > 50)
  )
    return 'personDeviation';
  return null;
}
export function parseSpending(
  row: Draft['spending'][number],
): PlannedSpending | null | undefined {
  if (!row.recipient && !row.age.trim() && !row.amount.trim()) return undefined;
  if (!SPENDING_RECIPIENTS.includes(row.recipient as SpendingRecipient))
    return null;
  const event = parseOptionalEvent(row.age, row.amount);
  return event
    ? { ...event, recipient: row.recipient as SpendingRecipient }
    : null;
}
export function parseOptionalEvent(
  age: string,
  amount: string,
): { age: number; amount: number } | null | undefined {
  if (!age.trim() && !amount.trim()) return undefined;
  const parsed = parseAmountDraft(amount);
  const value = parsed === null ? NaN : Number(parsed);
  const ageValue = Number(age);
  if (
    age.trim() === '' ||
    !Number.isInteger(ageValue) ||
    ageValue < 0 ||
    ageValue > MAX_PROJECTION_AGE ||
    amount.trim() === '' ||
    parsed === null ||
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    value > MAX_FINANCE_YEN
  )
    return null;
  return { age: ageValue, amount: value };
}
export function nullable(value: string): number | null {
  return value.trim() === '' ? null : Number(value);
}

export function parseDraft(
  draft: Draft,
  returnChoice: '0' | '2' | '4' | 'custom' | null,
  today: string,
): ParsedDraft {
  const assetValue = parseAmountDraft(draft.assets);
  const netValue =
    draft.netFlow.trim() === '' ? '0' : parseAmountDraft(draft.netFlow);
  const bandValues = draft.bands.map((b) => parseAmountDraft(b.annualInflow));
  const legacyBands = draft.bands.map((b, i) => {
    const netBand = Number(bandValues[i]);
    return {
      fromAge: Number(b.fromAge),
      annualInflow: Math.max(netBand, 0),
      annualOutflow: Math.max(-netBand, 0),
    };
  });
  const net = Number(netValue);
  const spending = draft.spending.map((row) => parseSpending(row));
  const invalidSpendingRow = spending.findIndex((row) => row === null);
  const invalidLovedOne = draft.lovedOnes.findIndex(lovedOneInvalidField);
  const invalidPersonField = lovedOneInvalidField(
    draft.lovedOnes[invalidLovedOne],
  );
  const lovedOnes: LovedOne[] = draft.lovedOnes
    .filter((p) => p.initials.trim() || p.relationship || p.age.trim())
    .map((p) => {
      const normalized = normalizeInitials(p.initials) ?? '';
      const editedAge = p.age !== p.displayedAge;
      const age = editedAge ? Number(p.age) : (p.sourceAge ?? Number(p.age));
      return {
        initials: normalized,
        relationship: p.relationship as LovedOne['relationship'],
        frequency: p.frequency || null,
        age,
        ageDate: !editedAge && p.sourceAgeDate ? p.sourceAgeDate : today,
        ...(p.meanAge.trim() ? { meanAge: Number(p.meanAge) } : {}),
        ...(p.standardDeviation.trim()
          ? { standardDeviation: Number(p.standardDeviation) }
          : {}),
      };
    });
  const inheritance = parseOptionalEvent(
    draft.inheritanceAge,
    draft.inheritanceAmount,
  );
  const finance: FinanceSettings = {
    assets: Number(assetValue),
    annualReturnPct: Number(draft.returnPct),
    inflationPct: Number(draft.inflation || 0),
    bands: [
      {
        fromAge: 0,
        annualInflow: Math.max(net, 0),
        annualOutflow: Math.max(-net, 0),
      },
      ...legacyBands,
    ],
    ...(spending.length
      ? {
          spending: spending.filter(
            (item): item is PlannedSpending =>
              item !== undefined && item !== null,
          ),
        }
      : {}),
    ...(inheritance ? { inheritance } : {}),
  };
  const financeComplete =
    assetValue !== null &&
    draft.returnPct.trim() !== '' &&
    returnChoice !== null &&
    netValue !== null &&
    bandValues.every((v) => v !== null) &&
    spending.every((row) => row !== null) &&
    inheritance !== null &&
    draft.bands.every((b) => b.fromAge !== '' && b.annualInflow !== '');

  return {
    finance,
    financeComplete,
    invalidLovedOne,
    invalidPersonField,
    invalidSpendingRow,
    lovedOnes,
    inheritance,
  };
}
export function validTimeDraft(draft: Draft): boolean {
  const work = nullable(draft.workHours);
  const endAge = nullable(draft.workEndAge);
  const validHours = (value: number | null) =>
    value === null || (Number.isFinite(value) && value >= 0 && value <= 168);
  return (
    validHours(work) &&
    (endAge === null ||
      (Number.isInteger(endAge) && endAge >= 0 && endAge <= MAX_PROJECTION_AGE))
  );
}
export function invalidTimeField(draft: Draft): string {
  const work = nullable(draft.workHours);
  const endAge = nullable(draft.workEndAge);
  if (work !== null && (!Number.isFinite(work) || work < 0 || work > 168))
    return 'workHours';
  if (endAge !== null && (!Number.isInteger(endAge) || endAge < 0))
    return 'workEndAge';
  return 'workHours';
}

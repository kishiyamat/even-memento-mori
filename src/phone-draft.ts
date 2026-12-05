import {
  MAX_FINANCE_YEN,
  MAX_FINANCE_RATE_PCT,
  MIN_FINANCE_RATE_PCT,
  MAX_PROJECTION_AGE,
  SPENDING_RECIPIENTS,
  type PlannedSpending,
  type FinanceDebt,
  type SpendingRecipient,
  type FinanceSettings,
  SPENDING_PURPOSES,
  type SpendingPurpose,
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
  annualLaborIncome: string;
  assets: string;
  returnPct: string;
  inflation: string;
  annualSpending: string;
  splitEnabled: boolean;
  spendingLiving: string;
  spendingSelf: string;
  spendingOthers: string;
  otherIncome: string;
  pensionStartAge: string;
  pensionAmount: string;
  bands: DraftBand[];
  currency: string;
  spending: {
    recipient: SpendingRecipient | '';
    purpose: SpendingPurpose | '';
    person: string;
    personInitials?: string;
    personRelationship?: string;
    daysTogether: string;
    age: string;
    amount: string;
    label: string;
  }[];
  debts: {
    label: string;
    principal: string;
    annualRatePct: string;
    remainingMonths: string;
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
  invalidDebtRow: number;
  invalidDebtField: string | null;
  lovedOnes: LovedOne[];
  inheritance: { age: number; amount: number } | null | undefined;
  financeIssue:
    | 'assets'
    | 'returnPct'
    | 'inflation'
    | 'annualSpending'
    | 'otherIncome'
    | 'pension'
    | 'spendingBreakdown'
    | 'laborIncome'
    | 'bands'
    | 'debts'
    | null;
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
  const noDetails =
    !row.recipient &&
    !row.person &&
    !row.label.trim() &&
    !row.daysTogether.trim() &&
    !row.age.trim() &&
    !row.amount.trim();
  if (noDetails && (!row.purpose || row.purpose === 'living')) return undefined;
  if (row.purpose && !SPENDING_PURPOSES.includes(row.purpose)) return null;
  if (
    row.recipient &&
    !SPENDING_RECIPIENTS.includes(row.recipient as SpendingRecipient)
  )
    return null;
  if (!row.purpose && !row.recipient) return null;
  const label = row.label.trim();
  if (label.length > 40) return null;
  const event = parseOptionalEvent(row.age, row.amount);
  if (!event) return null;
  let withPerson: PlannedSpending['withPerson'];
  if (row.person) {
    const [rawInitials, relationship, ...rest] = row.person.split('|');
    const initials = normalizeInitials(rawInitials ?? '');
    if (
      rest.length ||
      !initials ||
      !LOVED_ONE_RELATIONS.some((r) => r === relationship)
    )
      return null;
    withPerson = {
      initials,
      relationship: relationship as NonNullable<
        PlannedSpending['withPerson']
      >['relationship'],
    };
  }
  let daysTogether: number | undefined;
  if (row.daysTogether.trim()) {
    daysTogether = Number(row.daysTogether);
    if (
      !withPerson ||
      !Number.isInteger(daysTogether) ||
      daysTogether < 1 ||
      daysTogether > 366
    )
      return null;
  }
  return {
    ...event,
    ...(label ? { label } : {}),
    ...(row.recipient ? { recipient: row.recipient as SpendingRecipient } : {}),
    ...(row.purpose ? { purpose: row.purpose } : {}),
    ...(withPerson ? { withPerson } : {}),
    ...(daysTogether !== undefined ? { daysTogether } : {}),
  };
}

function parseDebtRow(row: Draft['debts'][number]): {
  debt: FinanceDebt | null;
  invalidField: string | null;
} {
  const label = row.label.trim();
  const empty =
    !label &&
    !row.principal.trim() &&
    !row.annualRatePct.trim() &&
    !row.remainingMonths.trim();
  if (empty) return { debt: null, invalidField: null };
  if (label.length > 40) return { debt: null, invalidField: 'debtLabel' };
  const parsedPrincipal = parseAmountDraft(row.principal);
  const principal = parsedPrincipal === null ? NaN : Number(parsedPrincipal);
  if (
    !row.principal.trim() ||
    !Number.isSafeInteger(principal) ||
    principal <= 0 ||
    principal > MAX_FINANCE_YEN
  )
    return { debt: null, invalidField: 'debtPrincipal' };
  const annualRatePct = Number(row.annualRatePct);
  if (
    !row.annualRatePct.trim() ||
    !Number.isFinite(annualRatePct) ||
    annualRatePct < 0 ||
    annualRatePct > 100
  )
    return { debt: null, invalidField: 'debtRate' };
  const remainingMonths = Number(row.remainingMonths);
  if (
    !row.remainingMonths.trim() ||
    !Number.isInteger(remainingMonths) ||
    remainingMonths < 1 ||
    remainingMonths > 1440
  )
    return { debt: null, invalidField: 'debtTerm' };
  return {
    debt: {
      ...(label ? { label } : {}),
      principal,
      annualRatePct,
      remainingMonths,
    },
    invalidField: null,
  };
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

type FinanceIssue = ParsedDraft['financeIssue'];
type EditableBand = {
  ageText: string;
  age: number;
  inflow: string | null;
  outflow: string | null;
};

function financeDraftIssue(
  draft: Draft,
  returnChoice: '0' | '2' | '4' | 'custom' | null,
  assetValue: string | null,
  returnValue: number,
  inflationValue: number,
  spendingValue: string | null,
  splitValues: [string | null, string | null, string | null] | null,
  pensionValid: boolean,
  otherIncomeValue: string | null,
  editableBands: EditableBand[],
): FinanceIssue {
  const assets = Number(assetValue);
  if (
    assetValue === null ||
    !Number.isSafeInteger(assets) ||
    assets < 0 ||
    assets > MAX_FINANCE_YEN
  )
    return 'assets';

  if (
    draft.returnPct.trim() === '' ||
    !Number.isFinite(returnValue) ||
    returnValue < MIN_FINANCE_RATE_PCT ||
    returnValue > MAX_FINANCE_RATE_PCT ||
    returnChoice === null
  )
    return 'returnPct';

  const realGrowthFactor = (1 + returnValue / 100) / (1 + inflationValue / 100);
  if (
    !Number.isFinite(inflationValue) ||
    inflationValue < MIN_FINANCE_RATE_PCT ||
    inflationValue > MAX_FINANCE_RATE_PCT ||
    !Number.isFinite(realGrowthFactor) ||
    realGrowthFactor > 200
  )
    return 'inflation';

  const spending = splitValues?.every((v) => v !== null)
    ? splitValues.reduce((sum, v) => sum + Number(v), 0)
    : Number(spendingValue);
  const otherIncome = Number(otherIncomeValue);
  if (
    splitValues &&
    (splitValues.some(
      (v) =>
        v === null ||
        !Number.isSafeInteger(Number(v)) ||
        Number(v) < 0 ||
        Number(v) > MAX_FINANCE_YEN,
    ) ||
      splitValues.reduce((sum, v) => sum + Number(v ?? 0), 0) > MAX_FINANCE_YEN)
  )
    return 'spendingBreakdown';
  if (
    splitValues &&
    splitValues.every((v) => v !== null) &&
    !Number.isSafeInteger(spending)
  )
    return 'spendingBreakdown';
  if (
    (!splitValues && spendingValue === null) ||
    !Number.isSafeInteger(spending) ||
    spending < 0 ||
    spending > MAX_FINANCE_YEN
  )
    return 'annualSpending';
  if (!pensionValid) return 'pension';
  if (
    otherIncomeValue === null ||
    !Number.isSafeInteger(otherIncome) ||
    otherIncome < 0 ||
    otherIncome > MAX_FINANCE_YEN
  )
    return 'otherIncome';

  const seenAges = new Set<number>();
  for (const band of editableBands) {
    if (
      !Number.isInteger(band.age) ||
      band.age <= 0 ||
      band.age > MAX_PROJECTION_AGE ||
      band.inflow === null ||
      band.outflow === null
    )
      return 'bands';

    const inflow = Number(band.inflow);
    const outflow = Number(band.outflow);
    if (
      !Number.isSafeInteger(inflow) ||
      inflow < 0 ||
      inflow > MAX_FINANCE_YEN ||
      !Number.isSafeInteger(outflow) ||
      outflow < 0 ||
      outflow > MAX_FINANCE_YEN
    )
      return 'bands';
    if (seenAges.has(band.age)) return 'bands';
    seenAges.add(band.age);
  }
  return null;
}

export function parseDraft(
  draft: Draft,
  returnChoice: '0' | '2' | '4' | 'custom' | null,
  today: string,
): ParsedDraft {
  const assetValue = parseAmountDraft(draft.assets);
  const spendingValue =
    draft.annualSpending.trim() === ''
      ? '0'
      : parseAmountDraft(draft.annualSpending);
  const splitTouched = [
    draft.spendingLiving,
    draft.spendingSelf,
    draft.spendingOthers,
  ].some((value) => value.trim() !== '');
  const splitValues =
    draft.splitEnabled && splitTouched
      ? ([draft.spendingLiving, draft.spendingSelf, draft.spendingOthers].map(
          (value) => (value.trim() === '' ? '0' : parseAmountDraft(value)),
        ) as [string | null, string | null, string | null])
      : null;
  const pensionParsed = draft.pensionAmount.trim()
    ? parseAmountDraft(draft.pensionAmount)
    : null;
  const pensionAge = draft.pensionStartAge.trim()
    ? Number(draft.pensionStartAge)
    : NaN;
  const pensionTouched =
    draft.pensionStartAge.trim() !== '' || draft.pensionAmount.trim() !== '';
  const pensionValid =
    !pensionTouched ||
    (Number.isInteger(pensionAge) &&
      pensionAge >= 0 &&
      pensionAge <= MAX_PROJECTION_AGE &&
      pensionParsed !== null &&
      Number(pensionParsed) > 0 &&
      Number(pensionParsed) <= MAX_FINANCE_YEN);
  const otherIncomeValue =
    draft.otherIncome.trim() === '' ? '0' : parseAmountDraft(draft.otherIncome);
  const laborValue =
    draft.annualLaborIncome.trim() === ''
      ? null
      : parseAmountDraft(draft.annualLaborIncome);
  const inflationValue =
    draft.inflation.trim() === '' ? 0 : Number(draft.inflation);
  const editableBands = draft.bands.flatMap((band) => {
    if (
      band.fromAge.trim() === '' &&
      band.annualInflow.trim() === '' &&
      band.annualOutflow.trim() === ''
    )
      return [];
    return [
      {
        ageText: band.fromAge,
        age: Number(band.fromAge),
        inflow:
          band.annualInflow.trim() === ''
            ? '0'
            : parseAmountDraft(band.annualInflow),
        outflow:
          band.annualOutflow.trim() === ''
            ? '0'
            : parseAmountDraft(band.annualOutflow),
      },
    ];
  });
  const legacyBands = editableBands
    .filter((band) => band.ageText.trim() !== '')
    .map((band) => {
      return {
        fromAge: band.age,
        annualInflow: Number(band.inflow ?? 0),
        annualOutflow: Number(band.outflow ?? 0),
      };
    });
  const spending = splitValues?.every((v) => v !== null)
    ? splitValues.reduce((sum, v) => sum + Number(v), 0)
    : Number(spendingValue);
  const otherIncome = Number(otherIncomeValue);
  const plannedSpending = draft.spending.map((row) => parseSpending(row));
  const invalidSpendingRow = plannedSpending.findIndex((row) => row === null);
  const parsedDebts = draft.debts.map(parseDebtRow);
  const invalidDebtRow = parsedDebts.findIndex(
    (row) => row.invalidField !== null,
  );
  const invalidDebtField = parsedDebts[invalidDebtRow]?.invalidField ?? null;
  const debts = parsedDebts.flatMap((row) => (row.debt ? [row.debt] : []));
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
  const returnValue = Number(draft.returnPct);
  const financeIssue = financeDraftIssue(
    draft,
    returnChoice,
    assetValue,
    returnValue,
    inflationValue,
    splitValues?.every((v) => v !== null) ? String(spending) : spendingValue,
    splitValues,
    pensionValid,
    otherIncomeValue,
    editableBands,
  );
  const laborNumber = laborValue === null ? null : Number(laborValue);
  const laborInvalid =
    draft.annualLaborIncome.trim() !== '' &&
    (laborValue === null ||
      !Number.isSafeInteger(laborNumber) ||
      laborNumber! < 0 ||
      laborNumber! > MAX_FINANCE_YEN);
  const finalFinanceIssue = laborInvalid
    ? 'laborIncome'
    : (financeIssue ?? (invalidDebtRow >= 0 ? 'debts' : null));
  const finance: FinanceSettings = {
    assets: Number(assetValue),
    annualReturnPct: returnValue,
    inflationPct: inflationValue,
    ...(laborNumber !== null && !laborInvalid
      ? { annualLaborIncome: laborNumber }
      : {}),
    bands: [
      {
        fromAge: 0,
        annualInflow: otherIncome,
        annualOutflow: spending,
        ...(splitValues?.every((v) => v !== null)
          ? {
              spendingBreakdown: {
                living: Number(splitValues[0]),
                self: Number(splitValues[1]),
                others: Number(splitValues[2]),
              },
            }
          : {}),
      },
      ...legacyBands,
    ],
    ...(pensionTouched && pensionValid && pensionParsed !== null
      ? {
          pension: {
            startAge: pensionAge,
            annualAmount: Number(pensionParsed),
          },
        }
      : {}),
    ...(debts.length ? { debts } : {}),
    ...(plannedSpending.length
      ? {
          spending: plannedSpending.filter(
            (item): item is PlannedSpending =>
              item !== undefined && item !== null,
          ),
        }
      : {}),
    ...(inheritance ? { inheritance } : {}),
  };
  const financeComplete =
    finalFinanceIssue === null &&
    plannedSpending.every((row) => row !== null) &&
    invalidDebtRow === -1 &&
    inheritance !== null &&
    pensionValid;

  return {
    finance,
    financeComplete,
    invalidLovedOne,
    invalidPersonField,
    invalidSpendingRow,
    invalidDebtRow,
    invalidDebtField,
    lovedOnes,
    inheritance,
    financeIssue: finalFinanceIssue,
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

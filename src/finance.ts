import {
  LOVED_ONE_RELATIONS,
  normalizeInitials,
  type LovedOneRelation,
} from './loved-ones';

export const SPENDING_PURPOSES = ['living', 'self', 'others'] as const;
export type SpendingPurpose = (typeof SPENDING_PURPOSES)[number];
export type SpendingBreakdown = Record<SpendingPurpose, number>;

export type FinanceBand = {
  fromAge: number;
  annualInflow: number;
  annualOutflow: number;
  spendingBreakdown?: SpendingBreakdown;
};

export type FinanceEvent = { age: number; amount: number };
export const SPENDING_RECIPIENTS = [
  'parent',
  'child',
  'partner',
  'friend',
] as const;
export type SpendingRecipient = (typeof SPENDING_RECIPIENTS)[number];
export type PlannedSpending = FinanceEvent & {
  label?: string;
  recipient?: SpendingRecipient;
  purpose?: SpendingPurpose;
  withPerson?: { initials: string; relationship: LovedOneRelation };
  daysTogether?: number;
};

export function getSpendingPurpose(entry: PlannedSpending): SpendingPurpose {
  return entry.purpose ?? (entry.recipient !== undefined ? 'others' : 'living');
}

function financeEventEffectiveAge(
  event: FinanceEvent,
  currentAge: number,
  horizonAge: number,
): number | null {
  if (
    currentAge >= horizonAge ||
    event.age < Math.floor(currentAge) ||
    event.age > horizonAge
  ) {
    return null;
  }
  return event.age <= currentAge ? currentAge : event.age;
}

export function isFinanceEventInProjection(
  event: FinanceEvent,
  currentAge: number,
  horizonAge: number,
): boolean {
  return financeEventEffectiveAge(event, currentAge, horizonAge) !== null;
}

export type FinanceSettings = {
  assets: number;
  annualReturnPct: number;
  inflationPct: number;
  bands: FinanceBand[];
  annualLaborIncome?: number;
  spending?: PlannedSpending[];
  parentSpending?: FinanceEvent;
  inheritance?: FinanceEvent;
  pension?: { startAge: number; annualAmount: number };
  debts?: FinanceDebt[];
};

export type FinanceDebt = {
  label?: string;
  principal: number;
  annualRatePct: number;
  remainingMonths: number;
};

export type FinanceProjection = {
  points: { age: number; balance: number }[];
  periods: {
    startAge: number;
    endAge: number;
    laborIncome: number;
    investmentGain: number;
    otherNetFlow: number;
    pensionIncome: number;
    debtPayment?: number;
  }[];
  debtBalances?: number[];
  endBalance: number;
  firstShortfallAge: number | null;
};

// Limits keep all projections through age 120 within finite JavaScript numbers.
export const MAX_FINANCE_YEN = 1_000_000_000_000_000;
export const MIN_FINANCE_RATE_PCT = -99;
export const MAX_FINANCE_RATE_PCT = 100;
export const MAX_PROJECTION_AGE = 120;

export function getPlannedSpending(
  settings: FinanceSettings,
): readonly PlannedSpending[] {
  if (settings.spending !== undefined) return settings.spending;
  return settings.parentSpending
    ? [{ ...settings.parentSpending, recipient: 'parent' }]
    : [];
}

function isYen(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= MAX_FINANCE_YEN
  );
}

function isRate(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= MIN_FINANCE_RATE_PCT &&
    value <= MAX_FINANCE_RATE_PCT
  );
}

/** Fixed nominal monthly installment for a level-payment debt. */
export function monthlyDebtPayment(debt: FinanceDebt): number {
  const monthlyRate = debt.annualRatePct / 1200;
  if (monthlyRate === 0) return debt.principal / debt.remainingMonths;
  const denominator = -Math.expm1(
    -debt.remainingMonths * Math.log1p(monthlyRate),
  );
  return (debt.principal * monthlyRate) / denominator;
}

type DebtSchedule = { payments: number[]; balances: number[] };

function buildDebtSchedule(debt: FinanceDebt): DebtSchedule {
  const rate = debt.annualRatePct / 1200;
  const installment = monthlyDebtPayment(debt);
  let outstanding = debt.principal;
  const payments: number[] = [];
  const balances: number[] = [outstanding];
  for (let month = 1; month <= debt.remainingMonths; month += 1) {
    const due = outstanding * rate;
    const payment =
      month === debt.remainingMonths
        ? outstanding + due
        : Math.min(installment, outstanding + due);
    outstanding = Math.max(0, outstanding + due - payment);
    payments.push(payment);
    balances.push(outstanding);
  }
  return { payments, balances };
}

function getIntervalDebtAmounts(
  schedules: DebtSchedule[],
  elapsedStart: number,
  elapsedEnd: number,
  inflationPct: number,
): { payment: number; balance: number } {
  const startMonth = Math.floor(elapsedStart * 12 + 1e-9);
  const endMonth = Math.floor(elapsedEnd * 12 + 1e-9);
  let realPayments = 0;
  let realDebtBalance = 0;
  schedules.forEach((schedule) => {
    for (
      let month = startMonth + 1;
      month <= Math.min(endMonth, schedule.payments.length);
      month += 1
    ) {
      realPayments +=
        schedule.payments[month - 1] / (1 + inflationPct / 100) ** (month / 12);
    }
    const paidMonths = Math.min(endMonth, schedule.payments.length);
    const nominalBalance = schedule.balances[paidMonths];
    realDebtBalance += nominalBalance / (1 + inflationPct / 100) ** elapsedEnd;
  });
  return { payment: realPayments, balance: realDebtBalance };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFinanceDebt(value: unknown): value is FinanceDebt {
  if (!isRecord(value)) return false;
  return (
    (value.label === undefined ||
      (typeof value.label === 'string' &&
        value.label === value.label.trim() &&
        value.label.length > 0 &&
        value.label.length <= 40)) &&
    isYen(value.principal) &&
    value.principal > 0 &&
    typeof value.annualRatePct === 'number' &&
    Number.isFinite(value.annualRatePct) &&
    value.annualRatePct >= 0 &&
    value.annualRatePct <= 100 &&
    typeof value.remainingMonths === 'number' &&
    Number.isSafeInteger(value.remainingMonths) &&
    value.remainingMonths > 0 &&
    value.remainingMonths <= 120 * 12
  );
}

function isSpendingPurpose(value: unknown): value is SpendingPurpose {
  return SPENDING_PURPOSES.some((purpose) => purpose === value);
}

function isLovedOneRelation(value: unknown): value is LovedOneRelation {
  return LOVED_ONE_RELATIONS.some((relation) => relation === value);
}

function isSpendingBreakdown(
  value: unknown,
  annualOutflow: number,
): value is SpendingBreakdown {
  if (!isRecord(value)) return false;
  const amounts = SPENDING_PURPOSES.map((purpose) => value[purpose]);
  return (
    amounts.every(isYen) &&
    amounts.reduce((sum, amount) => sum + amount, 0) === annualOutflow
  );
}

function isWithPerson(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.initials === 'string' &&
    normalizeInitials(value.initials) === value.initials &&
    isLovedOneRelation(value.relationship)
  );
}

function isPension(
  value: unknown,
): value is NonNullable<FinanceSettings['pension']> {
  if (!isRecord(value)) return false;
  return (
    typeof value.startAge === 'number' &&
    Number.isFinite(value.startAge) &&
    value.startAge >= 0 &&
    value.startAge <= MAX_PROJECTION_AGE &&
    isYen(value.annualAmount) &&
    value.annualAmount > 0
  );
}

export function isFinanceSettings(input: unknown): input is FinanceSettings {
  if (!input || typeof input !== 'object') return false;
  const candidate = input as Record<string, unknown>;
  if (
    !isYen(candidate.assets) ||
    !isRate(candidate.annualReturnPct) ||
    !isRate(candidate.inflationPct) ||
    (candidate.annualLaborIncome !== undefined &&
      !isYen(candidate.annualLaborIncome)) ||
    !Array.isArray(candidate.bands) ||
    candidate.bands.length === 0
  )
    return false;
  const realGrowthFactor =
    (1 + candidate.annualReturnPct / 100) / (1 + candidate.inflationPct / 100);
  if (realGrowthFactor > 200) return false;

  const isEvent = (event: unknown): event is FinanceEvent => {
    if (!event || typeof event !== 'object') return false;
    const value = event as Record<string, unknown>;
    return (
      typeof value.age === 'number' &&
      Number.isInteger(value.age) &&
      value.age >= 0 &&
      value.age <= MAX_PROJECTION_AGE &&
      typeof value.amount === 'number' &&
      Number.isSafeInteger(value.amount) &&
      value.amount > 0 &&
      value.amount <= MAX_FINANCE_YEN
    );
  };
  const isSpending = (entry: unknown): boolean => {
    if (!isRecord(entry)) return false;
    const value = entry;
    const recipient = value.recipient;
    const purposeProvided = value.purpose !== undefined;
    const validPurpose = !purposeProvided || isSpendingPurpose(value.purpose);
    const validRecipient =
      recipient === undefined ||
      SPENDING_RECIPIENTS.some((r) => r === recipient);
    const hasLegacyRecipient = recipient !== undefined;
    const validPerson =
      value.withPerson === undefined || isWithPerson(value.withPerson);
    const validDays =
      value.daysTogether === undefined ||
      (Number.isInteger(value.daysTogether) &&
        (value.daysTogether as number) >= 1 &&
        (value.daysTogether as number) <= 366 &&
        value.withPerson !== undefined);
    const validLabel =
      value.label === undefined ||
      (typeof value.label === 'string' &&
        value.label === value.label.trim() &&
        value.label.length > 0 &&
        value.label.length <= 40);
    return (
      isEvent(value) &&
      validLabel &&
      validPurpose &&
      validRecipient &&
      (purposeProvided || hasLegacyRecipient) &&
      validPerson &&
      validDays
    );
  };
  if (
    (candidate.spending !== undefined &&
      (!Array.isArray(candidate.spending) ||
        !candidate.spending.every(isSpending))) ||
    (candidate.parentSpending !== undefined &&
      !isEvent(candidate.parentSpending)) ||
    (candidate.inheritance !== undefined && !isEvent(candidate.inheritance)) ||
    (candidate.pension !== undefined && !isPension(candidate.pension)) ||
    (candidate.debts !== undefined &&
      (!Array.isArray(candidate.debts) ||
        !candidate.debts.every(isFinanceDebt)))
  )
    return false;

  const ages = new Set<number>();
  return candidate.bands.every((band: unknown) => {
    if (!isRecord(band)) return false;
    const value = band as Record<string, unknown>;
    if (
      typeof value.fromAge !== 'number' ||
      !Number.isSafeInteger(value.fromAge) ||
      value.fromAge < 0 ||
      value.fromAge > MAX_PROJECTION_AGE ||
      !isYen(value.annualInflow) ||
      !isYen(value.annualOutflow) ||
      (value.spendingBreakdown !== undefined &&
        !isSpendingBreakdown(value.spendingBreakdown, value.annualOutflow)) ||
      ages.has(value.fromAge)
    )
      return false;
    ages.add(value.fromAge);
    return true;
  });
}

/** Projects balances in today's money, applying each age band's net flow at interval end. */
export function projectFinance(
  settings: FinanceSettings,
  currentAge: number,
  horizonAge: number,
  options: { includeInheritance?: boolean; workEndAge?: number | null } = {},
): FinanceProjection {
  if (!isFinanceSettings(settings))
    throw new RangeError('Invalid finance settings');
  if (
    !Number.isFinite(currentAge) ||
    !Number.isFinite(horizonAge) ||
    currentAge < 0 ||
    horizonAge < 0 ||
    horizonAge > MAX_PROJECTION_AGE
  )
    throw new RangeError(
      'Current age must be nonnegative and horizon age must be between 0 and 120',
    );

  let balance = settings.assets;
  const points: FinanceProjection['points'] = [{ age: currentAge, balance }];
  const periods: FinanceProjection['periods'] = [];
  const debts = settings.debts ?? [];
  const hasDebts = debts.length > 0;
  const debtBalances: number[] = hasDebts
    ? [debts.reduce((sum, debt) => sum + debt.principal, 0)]
    : [];
  const debtSchedules = debts.map(buildDebtSchedule);
  let firstShortfallAge: number | null = balance < 0 ? currentAge : null;
  if (currentAge >= horizonAge) {
    return {
      points,
      periods,
      endBalance: balance,
      firstShortfallAge,
      ...(hasDebts ? { debtBalances } : {}),
    };
  }
  const spending = getPlannedSpending(settings);
  const inheritance = options.includeInheritance
    ? settings.inheritance
    : undefined;
  const spendingByAge = new Map<number, number>();
  for (const entry of spending) {
    const age = financeEventEffectiveAge(entry, currentAge, horizonAge);
    if (age !== null)
      spendingByAge.set(age, (spendingByAge.get(age) ?? 0) + entry.amount);
  }
  const inheritanceAge = inheritance
    ? financeEventEffectiveAge(inheritance, currentAge, horizonAge)
    : null;
  const applyEvents = (age: number) => {
    const spendingAmount = spendingByAge.get(age);
    if (spendingAmount !== undefined) {
      balance -= spendingAmount;
      if (firstShortfallAge === null && balance < 0) firstShortfallAge = age;
    }
    if (inheritance && inheritanceAge === age) balance += inheritance.amount;
    if (!Number.isFinite(balance))
      throw new RangeError('Projection exceeds numeric limits');
  };
  applyEvents(currentAge);
  points[0].balance = balance;
  const bands = [...settings.bands].sort(
    (left, right) => left.fromAge - right.fromAge,
  );
  const boundaryAges = new Set<number>([horizonAge]);
  for (let age = Math.floor(currentAge) + 1; age < horizonAge; age += 1) {
    boundaryAges.add(age);
  }
  for (const band of bands) {
    if (band.fromAge > currentAge && band.fromAge < horizonAge) {
      boundaryAges.add(band.fromAge);
    }
  }
  if (
    settings.pension &&
    settings.pension.startAge > currentAge &&
    settings.pension.startAge < horizonAge
  ) {
    boundaryAges.add(settings.pension.startAge);
  }
  const realGrowthFactor =
    (1 + settings.annualReturnPct / 100) / (1 + settings.inflationPct / 100);
  let intervalStart = currentAge;
  let bandIndex = 0;
  let activeBand: FinanceBand | undefined;
  const boundaries = [...boundaryAges].sort((left, right) => left - right);
  for (const intervalEnd of boundaries) {
    const duration = intervalEnd - intervalStart;
    const openingBalance = balance;
    if (balance > 0) balance *= realGrowthFactor ** duration;
    const investmentGain = balance - openingBalance;

    while (
      bandIndex < bands.length &&
      bands[bandIndex].fromAge <= intervalStart
    ) {
      activeBand = bands[bandIndex];
      bandIndex += 1;
    }
    const otherNetFlow = activeBand
      ? (activeBand.annualInflow - activeBand.annualOutflow) * duration
      : 0;
    balance += otherNetFlow;
    const cutoff = options.workEndAge ?? 0;
    const laborDuration =
      settings.annualLaborIncome && intervalStart < cutoff
        ? Math.max(0, Math.min(intervalEnd, cutoff) - intervalStart)
        : 0;
    const laborIncome = (settings.annualLaborIncome ?? 0) * laborDuration;
    balance += laborIncome;
    const pensionIncome = settings.pension
      ? settings.pension.annualAmount *
        Math.max(
          0,
          intervalEnd - Math.max(intervalStart, settings.pension.startAge),
        )
      : 0;
    balance += pensionIncome;
    let debtPayment: number | undefined;
    if (hasDebts) {
      const elapsedStart = intervalStart - currentAge;
      const elapsedEnd = intervalEnd - currentAge;
      const debtAmounts = getIntervalDebtAmounts(
        debtSchedules,
        elapsedStart,
        elapsedEnd,
        settings.inflationPct,
      );
      debtPayment = debtAmounts.payment;
      balance -= debtPayment;
      debtBalances.push(debtAmounts.balance);
    }
    if (!Number.isFinite(balance))
      throw new RangeError('Projection exceeds numeric limits');
    if (firstShortfallAge === null && balance < 0)
      firstShortfallAge = intervalEnd;
    periods.push({
      startAge: intervalStart,
      endAge: intervalEnd,
      laborIncome,
      investmentGain,
      otherNetFlow,
      pensionIncome,
      ...(hasDebts ? { debtPayment } : {}),
    });
    applyEvents(intervalEnd);
    points.push({ age: intervalEnd, balance });
    intervalStart = intervalEnd;
  }

  return {
    points,
    periods,
    endBalance: balance,
    firstShortfallAge,
    ...(hasDebts ? { debtBalances } : {}),
  };
}

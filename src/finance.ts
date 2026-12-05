export type FinanceBand = {
  fromAge: number;
  annualInflow: number;
  annualOutflow: number;
};

export type FinanceEvent = { age: number; amount: number };
export const SPENDING_RECIPIENTS = [
  'parent',
  'child',
  'partner',
  'friend',
] as const;
export type SpendingRecipient = (typeof SPENDING_RECIPIENTS)[number];
export type PlannedSpending = FinanceEvent & { recipient: SpendingRecipient };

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
};

export type FinanceProjection = {
  points: { age: number; balance: number }[];
  periods: {
    startAge: number;
    endAge: number;
    laborIncome: number;
    investmentGain: number;
    otherNetFlow: number;
  }[];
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
    if (!entry || typeof entry !== 'object') return false;
    const value = entry as Record<string, unknown>;
    const recipient = value.recipient;
    return (
      isEvent(value) &&
      SPENDING_RECIPIENTS.some(
        (allowedRecipient) => allowedRecipient === recipient,
      )
    );
  };
  if (
    (candidate.spending !== undefined &&
      (!Array.isArray(candidate.spending) ||
        !candidate.spending.every(isSpending))) ||
    (candidate.parentSpending !== undefined &&
      !isEvent(candidate.parentSpending)) ||
    (candidate.inheritance !== undefined && !isEvent(candidate.inheritance))
  )
    return false;

  const ages = new Set<number>();
  return candidate.bands.every((band: unknown) => {
    if (!band || typeof band !== 'object') return false;
    const value = band as Record<string, unknown>;
    if (
      typeof value.fromAge !== 'number' ||
      !Number.isSafeInteger(value.fromAge) ||
      value.fromAge < 0 ||
      value.fromAge > MAX_PROJECTION_AGE ||
      !isYen(value.annualInflow) ||
      !isYen(value.annualOutflow) ||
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
  let firstShortfallAge: number | null = balance < 0 ? currentAge : null;
  if (currentAge >= horizonAge) {
    return { points, periods, endBalance: balance, firstShortfallAge };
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
    });
    applyEvents(intervalEnd);
    points.push({ age: intervalEnd, balance });
    intervalStart = intervalEnd;
  }

  return { points, periods, endBalance: balance, firstShortfallAge };
}

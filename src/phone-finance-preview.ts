import {
  getSpendingPurpose,
  isFinanceEventInProjection,
  monthlyDebtPayment,
  type FinanceSettings,
} from './finance';
import { compactCurrency, formatCurrency } from './currency';
import type { Projection } from './projection';
import type { Language } from './settings';
import './phone-finance-preview.css';

const words = {
  en: {
    title: 'Finance preview',
    estimate: 'Quick estimate',
    currentAssets: 'Current assets',
    spending: 'Annual spending',
    living: 'Living',
    self: 'For me',
    others: 'For others',
    pension: 'Pension',
    pensionTimeline: 'Pension starts',
    incomeGap: 'No work or pension income',
    incomeGapSummary: 'No salary or pension: {start}–{end}',
    moreEvents: '+{count} more planned',
    withPerson: 'with',
    daysTogether: 'days together',
    eventSummary: 'Planned spending',
    otherIncome: 'Other annual income',
    futureSpending: 'Annual spending',
    futureIncome: 'Other annual income',
    labor: 'Labor income',
    investment: 'Investment gain / loss',
    otherFlow: 'Other net cash flow',
    tableFlowNote: 'Other cash flow is other income minus annual spending.',
    laborUntil: 'Labor income through',
    laborProjection: 'Labor income during projection',
    configuredLabor: 'Configured annual salary',
    assets: 'Projected assets',
    startingAssets: 'Starting assets',
    today: 'today’s money',
    perYear: '/ year',
    age: 'Age at period end',
    balance: 'Assets',
    debtPayment: 'Debt payment',
    debtBalance: 'Remaining debt',
    netAssets: 'Financial assets after debt',
    housingExcluded: 'Housing market value excluded',
    annualNet: 'Annual net',
    assetChange: 'Asset change',
    table: 'Yearly estimate',
    scrollHint: 'Swipe sideways to see more columns.',
    flows:
      'Investment gain/loss is after tax and adjusted for inflation. One-time events are reflected in the asset balance.',
    shortfall: 'Financial asset balance falls below zero',
    waiting: 'Complete valid finance inputs to preview.',
    review: 'Review the return assumption to see the asset path.',
    noPath: 'Asset path appears when a projection is available.',
    assumptions:
      'Assumes {return}% annual return and {inflation}% inflation; investment gains are after tax.',
    atAge: 'at age',
    breakdown: 'Estimate breakdown',
  },
  ja: {
    title: '資産プレビュー',
    estimate: '概算',
    currentAssets: '現在の資産',
    spending: '年間支出',
    living: '暮らすため',
    self: '自分のため',
    others: '人のため',
    pension: '年金',
    pensionTimeline: '年金開始',
    incomeGap: '労働・年金収入なし',
    incomeGapSummary: '給与・年金のない期間 {start}〜{end}',
    moreEvents: 'ほか{count}件',
    withPerson: '一緒に',
    daysTogether: '日',
    eventSummary: '予定している支出',
    otherIncome: 'その他の年間収入',
    futureSpending: '年間支出',
    futureIncome: 'その他の年間収入',
    labor: '労働収入',
    investment: '運用損益',
    otherFlow: 'その他の純キャッシュフロー',
    tableFlowNote: 'その他の収支は、その他の収入から年間支出を引いた額です。',
    laborUntil: '労働収入の終了',
    laborProjection: '試算期間中の労働収入',
    configuredLabor: '設定した年間給与',
    assets: '将来の資産',
    startingAssets: '現在の資産',
    today: '現在価値',
    perYear: '/ 年',
    age: '期末年齢',
    balance: '資産残高',
    debtPayment: 'ローン返済',
    debtBalance: 'ローン残高',
    netAssets: '金融資産 − 残債',
    housingExcluded: '住宅の市場価値は含みません',
    annualNet: '年間収支',
    assetChange: '資産の増減',
    table: '年ごとの試算',
    scrollHint: '左右にスワイプすると他の列を確認できます。',
    flows:
      '運用損益は税引後・インフレ調整後。一時的な入出金は資産残高に反映します。',
    shortfall: '金融資産残高がマイナスになる時期',
    waiting: '有効な金融入力をそろえると試算を表示します。',
    review: 'リターン設定を確認すると資産推移を表示できます。',
    noPath: '試算を利用できると資産推移を表示します。',
    assumptions:
      '年率リターン {return}%・インフレ率 {inflation}%（運用損益は税引後）',
    atAge: '歳時点',
    breakdown: '試算の内訳',
  },
} as const;

const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c]!,
  );

function effectiveBand(finance: FinanceSettings, age: number) {
  const bands = [...finance.bands].sort((a, b) => a.fromAge - b.fromAge);
  let active = bands[0];
  for (const band of bands) {
    if (band.fromAge > age) break;
    active = band;
  }
  return active;
}

function amount(value: number, language: Language, currency: string): string {
  if (!Number.isFinite(value)) return '—';
  return formatCurrency(Math.round(value), language, currency);
}

function ageLabel(value: number, language: Language): string {
  const age = new Intl.NumberFormat(language === 'ja' ? 'ja-JP' : 'en-US', {
    maximumFractionDigits: 1,
  }).format(value);
  return `${age}${language === 'ja' ? '歳' : ''}`;
}

function chart(
  points: { age: number; balance: number }[],
  language: Language,
  currency: string,
  alternate?: { age: number; balance: number }[],
) {
  const all = [...points, ...(alternate ?? [])];
  if (all.length < 2) return '';
  const startAge = Math.min(...all.map((p) => p.age));
  const endAge = Math.max(...all.map((p) => p.age));
  const ageSpan = endAge - startAge || 1;
  const scale = Math.max(1, ...all.map((p) => Math.abs(p.balance)));
  const min = Math.min(0, ...all.map((p) => p.balance / scale));
  const max = Math.max(0, ...all.map((p) => p.balance / scale));
  const span = max - min || Number.EPSILON;
  const x = (age: number) => 8 + ((age - startAge) / ageSpan) * 304;
  const y = (v: number) => 7 + ((max - v / scale) / span) * 68;
  const line = (series: { age: number; balance: number }[]) =>
    series
      .map(
        (p, i) =>
          `${i ? 'L' : 'M'}${x(p.age).toFixed(1)},${y(p.balance).toFixed(1)}`,
      )
      .join(' ');
  const baselineY = y(0).toFixed(1);
  return `<svg class="mm-finance-preview__chart" viewBox="0 0 320 92" role="img" aria-label="${esc(language === 'ja' ? '年齢ごとの資産残高の推移。金額は現在価値。' : 'Projected asset balance by age, in today’s money.')}" preserveAspectRatio="none"><line x1="8" x2="312" y1="${baselineY}" y2="${baselineY}" class="mm-finance-preview__zero"/><path d="${line(points)}" class="mm-finance-preview__line"/>${alternate ? `<path d="${line(alternate)}" class="mm-finance-preview__line mm-finance-preview__line--alt"/>` : ''}<text x="8" y="89">${esc(ageLabel(points[0].age, language))}</text><text x="312" y="89" text-anchor="end">${esc(ageLabel(points.at(-1)!.age, language))}</text><text x="8" y="10">${esc(compactCurrency(max * scale, language))} ${esc(currency)}</text><text x="312" y="${Math.max(12, Math.min(78, Number(baselineY) - 2)).toFixed(1)}" text-anchor="end">0</text></svg>`;
}

/** Inline, presentational finance estimate for the phone form. */
export function financePreviewMarkup(
  p: Projection | null,
  finance: FinanceSettings | null,
  language: Language,
  currency: string,
  workEndAge: number | null = null,
): string {
  const t = words[language];
  if (!finance)
    return `<section class="mm-finance-preview" aria-label="${esc(t.title)}"><h3>${esc(t.estimate)}</h3><p class="mm-finance-preview__empty">${esc(t.waiting)}</p></section>`;

  const projectedFinance = p?.finance ?? null;
  const debts = finance.debts ?? [];
  const hasDebts = debts.length > 0;
  const periods = projectedFinance?.periods ?? [];
  const points = projectedFinance?.points ?? [];
  const alternative = p?.financeWithInheritance?.points;
  const currentAge = p?.currentAge ?? finance.bands[0]?.fromAge ?? 0;
  const nextBand = [...finance.bands]
    .filter((b) => b.fromAge > currentAge)
    .sort((a, b) => a.fromAge - b.fromAge)[0];
  const currentBand = effectiveBand(finance, currentAge);
  const breakdown = currentBand?.spendingBreakdown;
  const currentDebt = debts.reduce((sum, debt) => sum + debt.principal, 0);
  const assetValue = projectedFinance?.endBalance ?? finance.assets;
  const benchmarkAge = points.at(-1)?.age;
  const estimateAge =
    benchmarkAge === undefined
      ? ''
      : ` · ${language === 'ja' ? `${ageLabel(benchmarkAge, language)}時点` : `${t.atAge} ${ageLabel(benchmarkAge, language)}`}`;
  const assumptions = t.assumptions
    .replace('{return}', String(finance.annualReturnPct))
    .replace('{inflation}', String(finance.inflationPct));
  const lastActiveLaborPeriod = [...periods]
    .reverse()
    .find((period) => period.laborIncome > 0);
  const lastPeriod = periods.at(-1);
  const hasLaborCutoff =
    lastActiveLaborPeriod !== undefined &&
    lastPeriod !== undefined &&
    lastActiveLaborPeriod.endAge < lastPeriod.endAge;
  const laborScope = hasLaborCutoff
    ? `${t.laborUntil} · ${ageLabel(lastActiveLaborPeriod.endAge, language)}`
    : lastActiveLaborPeriod
      ? t.laborProjection
      : t.configuredLabor;
  const laborSummary =
    finance.annualLaborIncome !== undefined
      ? `<div><span>${esc(laborScope)}</span><strong>${esc(amount(finance.annualLaborIncome, language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>`
      : '';
  const currentSpending = currentBand?.annualOutflow ?? 0;
  const currentIncome = currentBand?.annualInflow ?? 0;
  const spendingBreakdown = breakdown
    ? (['living', 'self', 'others'] as const)
        .map(
          (key) =>
            `<div><span>${esc(t[key])}</span><strong>${esc(amount(breakdown[key], language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>`,
        )
        .join('')
    : '';
  const pension = finance.pension;
  const pensionSummary = pension
    ? `<div><span>${esc(t.pension)} · ${esc(ageLabel(pension.startAge, language))}</span><strong>${esc(amount(pension.annualAmount, language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>`
    : '';
  const currentFinanceSummary = `<div><span>${esc(t.spending)}</span><strong>${esc(amount(currentSpending, language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>${spendingBreakdown}${pensionSummary}${currentIncome !== 0 ? `<div><span>${esc(t.otherIncome)}</span><strong>${esc(amount(currentIncome, language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>` : ''}`;
  const futureIncome = nextBand?.annualInflow ?? 0;
  const futureSummary = nextBand
    ? `<div><span>${esc(t.futureSpending)} · ${esc(ageLabel(nextBand.fromAge, language))}</span><strong>${esc(amount(nextBand.annualOutflow, language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>${futureIncome !== currentIncome ? `<div><span>${esc(t.futureIncome)} · ${esc(ageLabel(nextBand.fromAge, language))}</span><strong>${esc(amount(futureIncome, language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>` : ''}`
    : '';
  const endingDebt = projectedFinance?.debtBalances?.at(-1) ?? currentDebt;
  const debtSummary = hasDebts
    ? `<div><span>${esc(t.debtBalance)} · ${esc(t.today)}</span><strong>${esc(compactCurrency(currentDebt, language))}</strong><small>${esc(currency)}</small></div><div><span>${esc(t.debtBalance)} · ${esc(ageLabel(lastPeriod?.endAge ?? currentAge, language))}</span><strong>${esc(compactCurrency(endingDebt, language))}</strong><small>${esc(currency)}</small></div><div><span>${language === 'ja' ? '毎月の返済額（概算・名目）' : 'Approx. monthly debt payment (nominal)'}</span><strong>${esc(
        compactCurrency(
          debts.reduce((sum, debt) => sum + monthlyDebtPayment(debt), 0),
          language,
        ),
      )}</strong><small>${esc(currency)} / ${language === 'ja' ? '月' : 'month'}</small></div>`
    : '';
  const summary = `<div class="mm-finance-preview__summary">${laborSummary}${currentFinanceSummary}${futureSummary}${debtSummary}</div>${hasDebts ? `<p class="mm-finance-preview__flow-note">${esc(t.housingExcluded)}</p>` : ''}`;
  const estimate = `<div class="mm-finance-preview__lead"><strong>${esc(compactCurrency(assetValue, language))}</strong><span class="mm-finance-preview__currency">${esc(currency)} · ${esc(points.length ? t.today : t.currentAssets)}${points.length ? esc(estimateAge) : ''}</span></div><p class="mm-finance-preview__assumptions">${esc(assumptions)}</p>`;
  const debtBalances = projectedFinance?.debtBalances;
  const netPoints = points.map((point, index) => ({
    ...point,
    balance: point.balance - (debtBalances?.[index] ?? currentDebt),
  }));
  const rows = points
    .slice(1)
    .map((_, index) => {
      const point = points[index + 1];
      const period = periods[index];
      const pensionIncome = period.pensionIncome;
      const gapStart =
        workEndAge !== null ? workEndAge : lastActiveLaborPeriod?.endAge;
      const gap =
        (finance.annualLaborIncome ?? 0) > 0 &&
        pension &&
        gapStart !== undefined &&
        pension.startAge > gapStart &&
        period.laborIncome === 0 &&
        pensionIncome === 0 &&
        period.startAge < pension.startAge &&
        period.endAge > gapStart;
      const year = `${esc(ageLabel(period.startAge, language))}–${esc(ageLabel(period.endAge, language))}${gap ? ` · ${esc(t.incomeGap)}` : ''}`;
      const debtColumns = hasDebts
        ? `<td>${esc(amount(period.debtPayment ?? 0, language, currency))}</td><td>${esc(amount(debtBalances?.[index + 1] ?? currentDebt, language, currency))}</td><td>${esc(amount(netPoints[index + 1].balance, language, currency))}</td>`
        : '';
      return `<tr><th scope="row">${year}</th><td>${esc(amount(period.laborIncome, language, currency))}</td><td>${esc(amount(pensionIncome, language, currency))}</td><td>${esc(amount(period.investmentGain, language, currency))}</td><td>${esc(amount(period.otherNetFlow, language, currency))}</td>${debtColumns}<td>${esc(amount(point.balance - points[index].balance, language, currency))}</td><td>${esc(amount(point.balance, language, currency))}</td></tr>`;
    })
    .join('');
  const firstShortfallAge = projectedFinance?.firstShortfallAge ?? null;
  const shortfall =
    firstShortfallAge !== null
      ? `<p class="mm-finance-preview__shortfall">${esc(t.shortfall)} · ${esc(ageLabel(firstShortfallAge, language))}</p>`
      : '';
  const gapStart = workEndAge ?? lastActiveLaborPeriod?.endAge;
  const gapEnd = pension?.startAge;
  const visibleGapStart =
    gapStart === undefined ? undefined : Math.max(gapStart, currentAge);
  const visibleGapEnd =
    gapEnd === undefined || !lastPeriod
      ? undefined
      : Math.min(gapEnd, lastPeriod.endAge);
  const incomeGapSummary =
    (finance.annualLaborIncome ?? 0) > 0 &&
    visibleGapStart !== undefined &&
    visibleGapEnd !== undefined &&
    visibleGapEnd > visibleGapStart
      ? `<p class="mm-finance-preview__income-gap">${esc(t.incomeGapSummary.replace('{start}', ageLabel(visibleGapStart, language)).replace('{end}', ageLabel(visibleGapEnd, language)))}</p>`
      : '';
  const futureSpending = (finance.spending ?? [])
    .filter((event) =>
      isFinanceEventInProjection(
        event,
        currentAge,
        points.at(-1)?.age ?? currentAge,
      ),
    )
    .sort((a, b) => a.age - b.age);
  const namedEvents = futureSpending
    .slice(0, 3)
    .map((event) => {
      const purpose = getSpendingPurpose(event);
      const person = event.withPerson;
      const together = person
        ? ` · ${esc(t.withPerson)} ${esc(person.initials)}${event.daysTogether !== undefined ? ` · ${event.daysTogether} ${esc(t.daysTogether)}` : ''}`
        : event.daysTogether !== undefined
          ? ` · ${event.daysTogether} ${esc(t.daysTogether)}`
          : '';
      const label = event.label;
      return `<li>${label ? `${esc(label)} · ` : purpose ? `${esc(t[purpose])} · ` : ''}${esc(ageLabel(event.age, language))} · ${esc(amount(event.amount, language, currency))}${together}</li>`;
    })
    .join('');
  const moreCount = futureSpending.length - 3;
  const events = namedEvents
    ? `<ul class="mm-finance-preview__events" aria-label="${esc(t.eventSummary)}">${namedEvents}${moreCount > 0 ? `<li>${esc(t.moreEvents.replace('{count}', String(moreCount)))}</li>` : ''}</ul>`
    : '';
  if (!points.length) {
    const note = p ? t.review : t.noPath;
    return `<section class="mm-finance-preview" aria-label="${esc(t.title)}"><h3>${esc(t.estimate)}</h3>${estimate}<p class="mm-finance-preview__empty">${esc(note)}</p><details data-preview-detail="breakdown"><summary>${esc(t.breakdown)}</summary>${summary}${incomeGapSummary}${events}<p class="mm-finance-preview__flow-note">${esc(t.flows)}</p></details></section>`;
  }
  const debtHeaders = hasDebts
    ? `<th>${esc(t.debtPayment)}</th><th>${esc(t.debtBalance)}</th><th>${esc(t.netAssets)}</th>`
    : '';
  return `<section class="mm-finance-preview" aria-label="${esc(t.title)}"><h3>${esc(t.estimate)}</h3>${estimate}<figure>${chart(points, language, currency, alternative)}<figcaption>${esc(t.assets)} · ${esc(t.today)}${alternative ? ` <span class="mm-finance-preview__key">${language === 'ja' ? '基準 / 相続あり' : 'Baseline / with inheritance'}</span>` : ''}</figcaption></figure>${shortfall}<details data-preview-detail="breakdown"><summary>${esc(t.breakdown)}</summary>${summary}${incomeGapSummary}${events}<p class="mm-finance-preview__flow-note">${esc(t.flows)}</p></details><details data-preview-detail="yearly"><summary>${esc(t.table)}</summary><p class="mm-finance-preview__scroll-hint">${esc(t.scrollHint)}</p><p class="mm-finance-preview__scroll-hint">${esc(t.tableFlowNote)}</p><div class="mm-finance-preview__table-wrap"><table><thead><tr><th>${esc(t.age)}</th><th>${esc(t.labor)}</th><th>${esc(t.pension)}</th><th>${esc(t.investment)}</th><th>${esc(t.otherFlow)}</th>${debtHeaders}<th>${esc(t.assetChange)}</th><th>${esc(t.balance)}</th></tr></thead><tbody>${rows}</tbody></table></div></details></section>`;
}

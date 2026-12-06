import './phone-dashboard.css';
import { calculateProjection } from './projection';
import { compactCurrency, formatCurrency } from './currency';
import type { Language } from './settings';
import { DEFAULT_WORK_PROJECT_MONTHS } from './settings';
import type { Copy } from './phone-copy';
import { activityEstimates, formatProjectDuration } from './plan-copy';

export function cardsMarkup(
  p: ReturnType<typeof calculateProjection> | null,
  fmt: Intl.NumberFormat,
  c: Copy,
  language: Language,
  currency: string,
  lovedOneCount = 0,
) {
  const person = p?.lovedOnes[0];
  const activities = activityEstimates(person, language);
  const configuredActivities = activities.filter(
    (activity) => activity.count != null,
  );
  const primaryActivities = configuredActivities.length
    ? configuredActivities.slice(0, 2)
    : activities.slice(0, 2);
  const additionalActivityCount = Math.max(0, configuredActivities.length - 2);
  const peopleContext = person
    ? `${person.initials} · ${c.relationNames[person.relationship] ?? person.relationship}`
    : lovedOneCount > 0
      ? language === 'ja'
        ? '詳細を設定'
        : 'Set up details'
      : language === 'ja'
        ? '相手を設定'
        : 'No person set';
  const unsetLabel = language === 'ja' ? '未設定' : 'Not set';
  const peopleCountLabel =
    language === 'ja'
      ? `${fmt.format(lovedOneCount)}人`
      : `${fmt.format(lovedOneCount)} people`;
  const projectScenarios = p?.projectScenarios.length
    ? p.projectScenarios
    : DEFAULT_WORK_PROJECT_MONTHS.map((months) => ({ months, count: null }));
  const projectScenariosUnset = projectScenarios.every(
    ({ count }) => count == null,
  );
  const finance = p?.finance;
  const endBalance = finance
    ? formatCurrency(Math.round(finance.endBalance), language, currency)
    : '—';
  const points = finance?.points ?? [];
  const chart = points.length > 1 ? trajectoryChart(points, language, fmt) : '';
  const startBalance = points.length
    ? formatCurrency(Math.round(points[0]!.balance), language, currency)
    : null;
  const moneyCaption = finance
    ? language === 'ja'
      ? '基準年齢まで · 現在価値'
      : 'At benchmark · today’s value'
    : language === 'ja'
      ? '資産の設定'
      : 'Set up assets';
  const accessibleTrajectory = points.length
    ? language === 'ja'
      ? `資産推移。${points.map((point) => `${fmt.format(point.age)}歳 ${formatCurrency(Math.round(point.balance), language, currency)}`).join('、')}`
      : `Asset trajectory. ${points.map((point) => `age ${fmt.format(point.age)}, ${formatCurrency(Math.round(point.balance), language, currency)}`).join('; ')}`
    : language === 'ja'
      ? finance
        ? '推移データがありません'
        : '資産推移は未設定です'
      : finance
        ? 'No trajectory data'
        : 'Asset trajectory is not set';

  return `<section class="mm-dashboard" aria-label="${escape(c.title)}">
    <div class="mm-dashboard__time-grid">
      <button type="button" class="mm-dashboard__tile mm-dashboard__tile--people" data-settings-open="people" aria-label="${escape(`${c.people}: ${peopleContext}; ${activities.map(({ label, count }) => `${label}: ${count == null ? unsetLabel : fmt.format(count)}`).join(', ')}`)}">
        <span class="mm-dashboard__eyebrow">${escape(c.people)}<small>${escape(peopleCountLabel)}</small></span>
        <span class="mm-dashboard__context">${escape(peopleContext)}</span>
        ${primaryActivities.length ? `<span class="mm-dashboard__metrics mm-dashboard__metrics--activities${primaryActivities.length === 1 ? ' mm-dashboard__metrics--single' : ''}" aria-hidden="true">${primaryActivities.map(({ label, count }) => metricMarkup(label, count == null ? '—' : fmt.format(count), language === 'ja' && count != null ? '回' : '')).join('')}</span>` : ''}
        ${configuredActivities.length === 0 ? `<span class="mm-dashboard__unset">${escape(unsetLabel)}</span>` : ''}
        ${additionalActivityCount ? `<span class="mm-dashboard__context">${escape(language === 'ja' ? `ほか${fmt.format(additionalActivityCount)}件 · 詳細` : `+${fmt.format(additionalActivityCount)} more · Details`)}</span>` : ''}
      </button>
      <button type="button" class="mm-dashboard__tile mm-dashboard__tile--work" data-settings-open="time" aria-label="${escape(`${language === 'ja' ? '仕事のプロジェクト数' : 'Work projects'}; ${projectScenarios.map(({ months, count }) => `${formatProjectDuration(months, language, true)}: ${count == null ? unsetLabel : fmt.format(count)}`).join(', ') || unsetLabel}`)}">
        <span class="mm-dashboard__eyebrow">${escape(language === 'ja' ? '仕事のプロジェクト数' : 'Work projects')}</span>
        <span class="mm-dashboard__metrics mm-dashboard__metrics--years" aria-hidden="true">${projectScenarios.map(({ months, count }) => metricMarkup(formatProjectDuration(months, language, true), count == null ? '—' : fmt.format(count), language === 'ja' && count != null ? '件' : '')).join('')}</span>
        ${projectScenariosUnset ? `<span class="mm-dashboard__unset">${escape(unsetLabel)}</span>` : ''}
      </button>
    </div>
    <button type="button" class="mm-dashboard__assets" data-finance-open aria-haspopup="dialog" aria-controls="money" aria-label="${escape(`${c.money}: ${endBalance}, ${moneyCaption}`)}">
      <span class="mm-dashboard__assets-head"><span class="mm-dashboard__eyebrow">${escape(c.money)}<small>${escape(language === 'ja' ? '基準資産' : 'BENCHMARK ASSETS')}</small></span><strong class="mm-dashboard__asset-value">${escape(finance ? compactCurrency(finance.endBalance, language) : '—')}<small>${escape(currency)}</small></strong></span>
      ${chart || `<span class="mm-dashboard__chart-empty">${escape(language === 'ja' ? (finance ? '推移データがありません' : '資産推移は未設定です') : finance ? 'No trajectory data' : 'Asset trajectory is not set')}</span>`}
      <span class="mm-dashboard__assets-foot"><span>${escape(moneyCaption)}</span><span>${startBalance ? `${escape(startBalance)} → ` : ''}${escape(endBalance)}</span></span>
      <span class="sr-only" role="img" aria-label="${escape(accessibleTrajectory)}"></span>
    </button>
  </section>`;
}

function trajectoryChart(
  points: { age: number; balance: number }[],
  language: Language,
  fmt: Intl.NumberFormat,
) {
  const width = 280;
  const height = 58;
  const values = points.map((point) => point.balance);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const start = points[0]!;
  const end = points[points.length - 1]!;
  const ageSpan = end.age - start.age || 1;
  const coords = points.map((point) => ({
    x: 2 + ((point.age - start.age) / ageSpan) * (width - 4),
    y: height - 4 - ((point.balance - min) / span) * (height - 8),
  }));
  const path = coords
    .map(
      (point, index) =>
        `${index ? 'L' : 'M'}${point.x.toFixed(1)},${point.y.toFixed(1)}`,
    )
    .join(' ');
  const zeroY = height - 4 - ((0 - min) / span) * (height - 8);
  const scaleSummary =
    language === 'ja'
      ? `${fmt.format(start.age)}歳から${fmt.format(end.age)}歳まで`
      : `Age ${fmt.format(start.age)} to ${fmt.format(end.age)}`;
  return `<span class="mm-dashboard__chart" aria-label="${escape(`${language === 'ja' ? '資産推移' : 'Asset trajectory'}: ${scaleSummary}`)}">
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line class="mm-dashboard__zero" x1="0" x2="${width}" y1="${zeroY.toFixed(1)}" y2="${zeroY.toFixed(1)}"/><path class="mm-dashboard__line" d="${path}"/><circle class="mm-dashboard__dot" cx="${coords[coords.length - 1]!.x.toFixed(1)}" cy="${coords[coords.length - 1]!.y.toFixed(1)}" r="3"/></svg>
    <span class="mm-dashboard__axis"><span>${escape(language === 'ja' ? `${fmt.format(start.age)}歳` : `Age ${fmt.format(start.age)}`)}</span><span>${escape(language === 'ja' ? `${fmt.format(end.age)}歳` : `Age ${fmt.format(end.age)}`)}</span></span>
  </span>`;
}

function metricMarkup(label: string, value: string, unit = ''): string {
  return `<span class="mm-dashboard__metric${value.length > 5 ? ' mm-dashboard__metric--long' : ''}"><small>${escape(label)}</small><strong>${escape(value)}${unit ? `<small>${escape(unit)}</small>` : ''}</strong></span>`;
}

export function lovedProjectionMarkup(
  p: ReturnType<typeof calculateProjection> | null,
  c: Copy,
  language: Language,
  fmt: Intl.NumberFormat,
  count: number,
) {
  if (!count) return '';
  const projections = p?.lovedOnes ?? [];
  return `<section class="mm-loved-results" aria-label="${escape(c.people)}">${
    projections.length
      ? projections
          .map((person) => {
            const notSet = language === 'ja' ? '未設定' : 'Not set';
            const estimates = activityEstimates(person, language);
            return `<article><strong>${escape(person.initials)}</strong><span>${escape(c.relationNames[person.relationship] ?? person.relationship)}</span><dl class="mm-loved-results__estimates">${estimates
              .map(
                ({ label, count }) =>
                  `<div><dt>${escape(label)}</dt><dd>${count == null ? '—' : fmt.format(count)}${language === 'ja' && count != null ? '<small>回</small>' : ''}${count == null ? `<span>${escape(notSet)}</span>` : ''}</dd></div>`,
              )
              .join('')}</dl></article>`;
          })
          .join('')
      : `<p class="mm-loved-results__empty">${escape(language === 'ja' ? '旅行・食事の見込みは未設定です。' : 'Trip and meal estimates are not set.')}</p>`
  }</section>`;
}

export function financeResult(
  finance: NonNullable<ReturnType<typeof calculateProjection>['finance']>,
  alternative: NonNullable<
    ReturnType<typeof calculateProjection>['financeWithInheritance']
  > | null,
  language: Language,
  c: Copy,
  currency: string,
) {
  const ages = new Intl.NumberFormat(language === 'ja' ? 'ja-JP' : 'en-US', {
    maximumFractionDigits: 2,
  });
  const short = (age: number | null) => (age === null ? '—' : ages.format(age));
  const altByAge = new Map(alternative?.points.map((p) => [p.age, p.balance]));
  const baseByAge = new Map(finance.points.map((p) => [p.age, p.balance]));
  const allAges = [
    ...new Set([
      ...baseByAge.keys(),
      ...(alternative?.points.map((p) => p.age) ?? []),
    ]),
  ].sort((a, b) => a - b);
  const amountAt = (map: Map<number, number>, age: number) => {
    const balance = map.get(age);
    return balance === undefined
      ? '—'
      : formatCurrency(Math.round(balance), language, currency);
  };
  const rows = allAges
    .map(
      (age) =>
        `<tr><th scope="row">${ages.format(age)}</th><td>${amountAt(baseByAge, age)}</td>${alternative ? `<td>${amountAt(altByAge, age)}</td>` : ''}</tr>`,
    )
    .join('');
  const endBalance = (amount: number) =>
    formatCurrency(Math.round(amount), language, currency);
  return `<section class="mm-finance-result">
    ${alternative ? `<h2>${escape(c.finalBalance)}</h2><p>${escape(c.baseline)}<strong>${endBalance(finance.endBalance)}</strong></p><p>${escape(c.withInheritance)}<strong>${endBalance(alternative.endBalance)}</strong></p>` : ''}
    ${finance.firstShortfallAge === null ? '' : `<p>${alternative ? `${escape(c.baseline)} · ` : ''}${escape(c.shortfall)}<strong>${short(finance.firstShortfallAge)}</strong></p>`}
    ${alternative?.firstShortfallAge != null ? `<p>${escape(c.withInheritance)} · ${escape(c.shortfall)}<strong>${short(alternative.firstShortfallAge)}</strong></p>` : ''}
    <details data-key="trajectory"><summary>${escape(c.trajectory)}</summary><div class="mm-table-wrap"><table><thead><tr><th>${escape(c.age)}</th><th>${escape(alternative ? c.baseline : c.balanceHeader)} (${escape(currency)})</th>${alternative ? `<th>${escape(c.withInheritance)} (${escape(currency)})</th>` : ''}</tr></thead><tbody>${rows}</tbody></table></div></details>
  </section>`;
}

export function escape(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
}

export function card(
  title: string,
  value: string,
  unit: string,
  subtitle: string,
  opensMoney = false,
) {
  const content = `<span>${escape(title)}</span><strong>${escape(value)}</strong><small class="mm-unit">${escape(unit)}</small><small class="mm-caption">${escape(subtitle)}</small>`;
  return opensMoney
    ? `<button type="button" class="mm-card mm-card-link" data-finance-open aria-haspopup="dialog" aria-controls="money">${content}</button>`
    : `<article class="mm-card">${content}</article>`;
}

import { calculateProjection } from './projection';
import { compactCurrency, formatCurrency } from './currency';
import type { Language } from './settings';
import type { Copy } from './phone-copy';

export function cardsMarkup(
  p: ReturnType<typeof calculateProjection> | null,
  fmt: Intl.NumberFormat,
  c: Copy,
  language: Language,
  currency: string,
  lovedOneCount = 0,
) {
  const ended = p?.remainingDays === 0;
  const peopleValue = p?.peopleWeeks == null ? '—' : fmt.format(p.peopleWeeks);
  const peopleContext =
    p?.peopleWeeks == null
      ? c.peopleUnset
      : ended
        ? c.periodEnded
        : c.peopleWeeks;
  return `<section class="mm-cards" aria-label="${c.title}">${card(c.people, lovedOneCount ? fmt.format(lovedOneCount) : peopleValue, lovedOneCount ? (language === 'ja' ? '人' : 'people') : p?.peopleWeeks == null ? '' : language === 'ja' ? '週' : 'weeks', lovedOneCount ? c.expectedWeeks : peopleContext)}${card(c.work, p?.workHours == null ? '—' : fmt.format(p.workHours), language === 'ja' ? '時間' : 'hours', ended ? c.periodEnded : c.workHours)}${card(c.money, p?.finance ? compactCurrency(p.finance.endBalance, language) : '—', `${currency} ${language === 'ja' ? '現在価値' : 'today'}`, p?.financeWithInheritance ? c.excludedInheritance : ended && p?.finance ? c.currentAssets : c.endBalance, true)}</section>`;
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
  return `<section class="mm-loved-results" aria-label="${escape(c.people)}">${projections
    .map((person) => {
      const hasRange =
        person.lowWeeks !== null &&
        person.highWeeks !== null &&
        person.lowWeeks !== person.highWeeks;
      return `<article><strong>${escape(person.initials)}</strong><span>${escape(c.relationNames[person.relationship] ?? person.relationship)}</span><b>${person.weeks == null ? '—' : fmt.format(person.weeks)} ${language === 'ja' ? '週' : 'weeks'}</b>${hasRange ? `<small>${escape(c.range)} ${fmt.format(person.lowWeeks!)}–${fmt.format(person.highWeeks!)} ${language === 'ja' ? '週' : 'weeks'}</small>` : ''}</article>`;
    })
    .join('')}</section>`;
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

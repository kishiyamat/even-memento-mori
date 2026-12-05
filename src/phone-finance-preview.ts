import type { FinanceSettings } from './finance';
import { compactCurrency, formatCurrency } from './currency';
import type { Projection } from './projection';
import type { Language } from './settings';
import './phone-finance-preview.css';

const words = {
  en: {
    title: 'Finance preview',
    currentNet: 'Annual net now',
    changeNet: 'Annual net after',
    assets: 'Projected assets',
    startingAssets: 'Starting assets',
    today: 'today’s money',
    perYear: '/ year',
    age: 'Age',
    balance: 'Assets',
    annualNet: 'Annual net',
    assetChange: 'Asset change',
    table: 'Yearly estimate',
    flows: 'Net contributions; asset change also includes investment growth.',
    shortfall: 'Below zero',
    waiting: 'Complete valid finance inputs to preview.',
    review: 'Review the return assumption to see the asset path.',
    noPath: 'Asset path appears when a projection is available.',
  },
  ja: {
    title: '資産プレビュー',
    currentNet: '現在の年間収支',
    changeNet: '変更後の年間収支',
    assets: '将来の資産',
    startingAssets: '現在の資産',
    today: '現在価値',
    perYear: '/ 年',
    age: '年齢',
    balance: '資産残高',
    annualNet: '年間収支',
    assetChange: '資産の増減',
    table: '年ごとの試算',
    flows: '年間収支は入出金の差。資産の増減には運用分も含みます。',
    shortfall: '資産がマイナス',
    waiting: '有効な金融入力をそろえると試算を表示します。',
    review: 'リターン設定を確認すると資産推移を表示できます。',
    noPath: '試算を利用できると資産推移を表示します。',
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

function annualNet(finance: FinanceSettings, age: number): number {
  const bands = [...finance.bands].sort((a, b) => a.fromAge - b.fromAge);
  let active = bands[0];
  for (const band of bands) {
    if (band.fromAge > age) break;
    active = band;
  }
  return (active?.annualInflow ?? 0) - (active?.annualOutflow ?? 0);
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
): string {
  const t = words[language];
  if (!finance)
    return `<section class="mm-finance-preview" aria-label="${esc(t.title)}"><h3>${esc(t.title)}</h3><p class="mm-finance-preview__empty">${esc(t.waiting)}</p></section>`;

  const points = p?.finance?.points ?? [];
  const alternative = p?.financeWithInheritance?.points;
  const currentAge = p?.currentAge ?? finance.bands[0]?.fromAge ?? 0;
  const nextBand = [...finance.bands]
    .filter((b) => b.fromAge > currentAge)
    .sort((a, b) => a.fromAge - b.fromAge)[0];
  const currentNet = annualNet(finance, currentAge);
  const projectedFinance = p?.finance ?? null;
  const assetValue = projectedFinance?.endBalance ?? finance.assets;
  const assetLabel = projectedFinance ? t.assets : t.startingAssets;
  const summary = `<div class="mm-finance-preview__summary"><div><span>${esc(t.currentNet)}</span><strong>${esc(amount(currentNet, language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>${nextBand ? `<div><span>${esc(t.changeNet)} · ${esc(ageLabel(nextBand.fromAge, language))}</span><strong>${esc(amount(annualNet(finance, nextBand.fromAge), language, currency))}</strong><small>${esc(currency)} ${esc(t.perYear)}</small></div>` : ''}<div><span>${esc(assetLabel)}</span><strong>${esc(compactCurrency(assetValue, language))}</strong><small>${esc(currency)} · ${esc(t.today)}</small></div></div>`;
  if (!points.length) {
    const note = p ? t.review : t.noPath;
    return `<section class="mm-finance-preview" aria-label="${esc(t.title)}"><h3>${esc(t.title)}</h3>${summary}<p class="mm-finance-preview__empty">${esc(note)}</p></section>`;
  }

  const rows = points
    .slice(1)
    .map((point, index) => {
      const prior = points[index];
      const midAge = (prior.age + point.age) / 2;
      const net = annualNet(finance, midAge) * (point.age - prior.age);
      const change = point.balance - prior.balance;
      return `<tr><th scope="row">${esc(ageLabel(point.age, language))}</th><td>${esc(amount(net, language, currency))}</td><td>${esc(amount(change, language, currency))}</td><td>${esc(amount(point.balance, language, currency))}</td></tr>`;
    })
    .join('');
  const firstShortfallAge = projectedFinance?.firstShortfallAge ?? null;
  const shortfall =
    firstShortfallAge !== null
      ? `<p class="mm-finance-preview__shortfall">${esc(t.shortfall)} · ${esc(ageLabel(firstShortfallAge, language))}</p>`
      : '';
  return `<section class="mm-finance-preview" aria-label="${esc(t.title)}"><h3>${esc(t.title)}</h3><p class="mm-finance-preview__today">${esc(t.today)}</p>${summary}<figure>${chart(points, language, currency, alternative)}<figcaption>${esc(t.assets)} · ${esc(t.today)}${alternative ? ` <span class="mm-finance-preview__key">${language === 'ja' ? '基準 / 相続あり' : 'Baseline / with inheritance'}</span>` : ''}</figcaption></figure><p class="mm-finance-preview__flow-note">${esc(t.flows)}</p>${shortfall}<details><summary>${esc(t.table)}</summary><div class="mm-finance-preview__table-wrap"><table><thead><tr><th>${esc(t.age)}</th><th>${esc(t.annualNet)}</th><th>${esc(t.assetChange)}</th><th>${esc(t.balance)}</th></tr></thead><tbody>${rows}</tbody></table></div></details></section>`;
}

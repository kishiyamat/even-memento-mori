import {
  calculateProjection,
  LIFE_DATA_YEAR,
  LIFE_EXPECTANCY,
  LIFE_SOURCE_URL,
} from './projection';
import {
  MAX_FINANCE_RATE_PCT,
  MAX_PROJECTION_AGE,
  MIN_FINANCE_RATE_PCT,
  type FinanceSettings,
} from './finance';
import { validateSettings, type Language, type Settings } from './settings';
import { ageFromBirthDate, birthDateForAge, isBirthDate } from './calendar';
import { DEFAULT_STARTING_AGE } from './settings';
import {
  compactCurrency,
  currencyChoices,
  defaultCurrency,
  formatCurrency,
  isCurrencyCode,
} from './currency';
import './phone.css';
import { formatAmountDraft, parseAmountDraft } from './amount';

type Copy = {
  title: string;
  language: string;
  people: string;
  work: string;
  money: string;
  hoursWeek: string;
  endAge: string;
  birth: string;
  profile: string;
  time: string;
  finance: string;
  assets: string;
  returnPct: string;
  inflation: string;
  ageBand: string;
  fromAge: string;
  inflow: string;
  outflow: string;
  addBand: string;
  remove: string;
  save: string;
  saved: string;
  invalid: string;
  failed: string;
  details: string;
  expectancy: string;
  source: string;
  endBalance: string;
  shortfall: string;
  trajectory: string;
  age: string;
  balance: string;
  peopleHours: string;
  workHours: string;
  annual: string;
  optional: string;
  periodEnded: string;
  currentAssets: string;
  ageSummary: string;
  provisionalAge: string;
  startingAge: string;
  netFlow: string;
  returnReview: string;
  signedHint: string;
  currency: string;
  currencyNote: string;
};
const copy: Record<Language, Copy> = {
  ja: {
    title: 'これから',
    language: '表示言語',
    people: '大切な人',
    work: '仕事',
    money: 'お金',
    hoursWeek: '週あたりの時間',
    endAge: '仕事を終える年齢',
    birth: '生年月日',
    profile: 'あなた',
    time: '時間の設定',
    finance: 'お金の設定',
    assets: '現在の金融資産',
    returnPct: '税引後の期待リターン（年率・%）',
    inflation: 'インフレ率（年率・%）',
    ageBand: '年齢ごとの年間収支（現在の円）',
    fromAge: '開始年齢',
    inflow: '入金',
    outflow: '出金',
    addBand: '年齢帯を追加',
    remove: '削除',
    save: '設定を保存',
    saved: '保存しました。',
    invalid:
      '金融資産と税引後リターンを入力してください。時間・年齢帯の値も確認してください。',
    failed:
      '保存できませんでした。保存済みの設定を使っています。もう一度お試しください。',
    details: '前提と計算',
    expectancy: `出生時の平均寿命 ${LIFE_EXPECTANCY} 年を共通の基準年齢として使います（日本・男女計・${LIFE_DATA_YEAR}年）。個人の死亡日の予測ではありません。`,
    source: '出典',
    endBalance: '基準日時点',
    shortfall: '資産不足の可能性がある年齢',
    trajectory: '資産推移を見る',
    age: '年齢',
    balance: '資産額（現在の円）',
    peopleHours: '基準日まで',
    workHours: '残りの勤務時間',
    annual: '年',
    optional: '任意',
    periodEnded: '試算期間終了',
    currentAssets: '現在の資産',
    ageSummary: '歳',
    provisionalAge: '初期値は仮の年齢です。ご自身の年齢に変更してください。',
    startingAge: '年齢',
    netFlow: '年間の差し引き',
    returnReview:
      '税引後リターンを入力してください。以前の試算はこの前提を確認するまで表示しません。',
    signedHint: '＋ 入金 / − 出金',
    currency: '通貨',
    currencyNote:
      '通貨を変えると単位表示だけが変わります。金額は換算されません。',
  },
  en: {
    title: 'Looking ahead',
    language: 'Language',
    people: 'Loved ones',
    work: 'Work',
    money: 'Money',
    hoursWeek: 'Hours per week',
    endAge: 'Age to finish work',
    birth: 'Date of birth',
    profile: 'Profile',
    time: 'Time settings',
    finance: 'Money settings',
    assets: 'Current financial assets',
    returnPct: 'Expected after-tax return (annual, %)',
    inflation: 'Inflation (annual, %)',
    ageBand: 'Annual cash flow by age (today’s JPY)',
    fromAge: 'Starting age',
    inflow: 'Inflow',
    outflow: 'Outflow',
    addBand: 'Add age band',
    remove: 'Remove',
    save: 'Save settings',
    saved: 'Saved.',
    invalid:
      'Enter financial assets and an after-tax return. Also check time and age-band values.',
    failed:
      'Could not save. Your last saved settings remain in use. Please try again.',
    details: 'Assumptions and calculation',
    expectancy: `Life expectancy at birth, ${LIFE_EXPECTANCY} years, is the shared benchmark age (Japan, both sexes, ${LIFE_DATA_YEAR}). It is not an individual death prediction.`,
    source: 'Source',
    endBalance: 'At benchmark',
    shortfall: 'Potential shortfall age',
    trajectory: 'View asset trajectory',
    age: 'Age',
    balance: 'Assets (today’s JPY)',
    peopleHours: 'To benchmark',
    workHours: 'Remaining work',
    annual: 'yr',
    optional: 'Optional',
    periodEnded: 'Projection period ended',
    currentAssets: 'Current assets',
    ageSummary: ' years old',
    provisionalAge:
      'The starting age is a provisional default. Change it to your age.',
    startingAge: 'Your age',
    netFlow: 'Annual net cash flow',
    returnReview:
      'Enter an after-tax return. The prior projection stays hidden until this assumption is reviewed.',
    signedHint: '+ deposits / − withdrawals',
    currency: 'Currency',
    currencyNote:
      'Changing currency only changes the unit label; amounts are not converted.',
  },
};
type DraftBand = {
  fromAge: string;
  annualInflow: string;
  annualOutflow: string;
};
type Draft = {
  age: string;
  peopleHours: string;
  workHours: string;
  workEndAge: string;
  assets: string;
  returnPct: string;
  inflation: string;
  netFlow: string;
  bands: DraftBand[];
  currency: string;
};

export function mountPhone(
  root: HTMLElement,
  options: {
    settings: Settings | null;
    language: Language;
    save: (settings: Settings) => Promise<void>;
    today: () => string;
  },
): void {
  let language = options.settings?.language ?? options.language;
  const initialAge = options.settings
    ? ageFromBirthDate(options.settings.birthDate, options.today())
    : null;
  const saved = { current: options.settings };
  const draft: Draft = {
    age: String(initialAge ?? DEFAULT_STARTING_AGE),
    peopleHours:
      options.settings?.peopleHoursPerWeek == null
        ? ''
        : String(options.settings.peopleHoursPerWeek),
    workHours:
      options.settings?.workHoursPerWeek == null
        ? ''
        : String(options.settings.workHoursPerWeek),
    workEndAge:
      options.settings?.workEndAge == null
        ? ''
        : String(options.settings.workEndAge),
    assets: options.settings?.finance
      ? String(options.settings.finance.assets)
      : '',
    returnPct:
      options.settings?.finance && !options.settings.financeRequiresReturnReview
        ? String(options.settings.finance.annualReturnPct)
        : '',
    inflation: options.settings?.finance
      ? String(options.settings.finance.inflationPct)
      : '',
    netFlow: options.settings?.finance
      ? String(
          (options.settings.finance.bands.find((b) => b.fromAge === 0)
            ?.annualInflow ?? 0) -
            (options.settings.finance.bands.find((b) => b.fromAge === 0)
              ?.annualOutflow ?? 0),
        )
      : '0',
    bands:
      options.settings?.finance &&
      options.settings.finance.bands.some((b) => b.fromAge !== 0)
        ? options.settings.finance.bands
            .filter((b) => b.fromAge !== 0)
            .map((b) => ({
              fromAge: String(b.fromAge),
              annualInflow: String(b.annualInflow - b.annualOutflow),
              annualOutflow: '',
            }))
        : [],
    currency: isCurrencyCode(options.settings?.currency)
      ? options.settings!.currency!
      : defaultCurrency(navigator.language),
  };
  let busy = false,
    message = '';
  let returnChoice: '0' | '2' | '4' | 'custom' | null =
    options.settings?.finance && !options.settings.financeRequiresReturnReview
      ? ['0', '2', '4'].includes(
          String(options.settings.finance.annualReturnPct),
        )
        ? (String(options.settings.finance.annualReturnPct) as '0' | '2' | '4')
        : 'custom'
      : null;
  const open = new Set<string>(
    options.settings?.finance ? [] : ['finance', 'finance-advanced'],
  );
  const t = () => copy[language];
  function render() {
    const c = t();
    document.documentElement.lang = language;
    const p = summary();
    const fmt = new Intl.NumberFormat(language === 'ja' ? 'ja-JP' : 'en-US', {
      maximumFractionDigits: 0,
    });
    const currency =
      saved.current?.currency && isCurrencyCode(saved.current.currency)
        ? saved.current.currency
        : 'JPY';
    const cards = cardsMarkup(p, fmt, c, language, currency);
    const existingAge = saved.current
      ? ageFromBirthDate(saved.current.birthDate, options.today())
      : null;
    const profileSummary = `${existingAge === null ? draft.age : existingAge}${c.ageSummary}`;
    root.innerHTML = `<main class="mm-phone"><header><h1>${c.title}</h1><label class="mm-language"><span class="sr-only">${c.language}</span><select name="language"><option value="ja" ${language === 'ja' ? 'selected' : ''}>日本語</option><option value="en" ${language === 'en' ? 'selected' : ''}>English</option></select></label></header>${cards}${p?.finance ? financeResult(p.finance, language, c, currency) : ''}<form novalidate><details data-key="profile" ${open.has('profile') ? 'open' : ''}><summary>${c.profile}<small>${escape(profileSummary)}</small></summary>${numberField('age', c.startingAge, draft.age, '0', String(MAX_PROJECTION_AGE))}<p class="mm-note">${escape(c.provisionalAge)}</p></details><details data-key="time" ${open.has('time') ? 'open' : ''}><summary>${c.time}</summary><fieldset><legend>${c.people}</legend>${numberField('peopleHours', c.hoursWeek, draft.peopleHours, '0', '168')}</fieldset><fieldset><legend>${c.work}</legend>${numberField('workHours', c.hoursWeek, draft.workHours, '0', '168')}${numberField('workEndAge', c.endAge, draft.workEndAge, '0', String(MAX_PROJECTION_AGE))}</fieldset></details><section class="mm-money"><h2>${c.money}</h2><p class="mm-note">${saved.current?.financeRequiresReturnReview ? escape(c.returnReview) : language === 'ja' ? '基準年齢時点の資産を現在価値で試算します。' : 'Shows an estimate in today’s money at the benchmark age.'}</p><label>${escape(c.currency)}<select name="currency">${currencyChoices()
      .map(
        (code) =>
          `<option value="${escape(code)}" ${draft.currency === code ? 'selected' : ''}>${escape(code)}</option>`,
      )
      .join(
        '',
      )}</select></label><p class="mm-note">${escape(c.currencyNote)}</p>${amountField('assets', `${c.assets.replace(/\s*\([^)]*\)/, '')} (${draft.currency})`, draft.assets)}${returnPicker(returnChoice, draft.returnPct, c.returnPct, language)}${numberField('inflation', c.inflation, draft.inflation || '0', String(MIN_FINANCE_RATE_PCT), String(MAX_FINANCE_RATE_PCT))}${signedAmountField('netFlow', `${c.netFlow.replace(/\s*\([^)]*\)/, '')} (${draft.currency})`, draft.netFlow || '0', c.signedHint)}<details class="mm-advanced" data-key="finance-advanced" ${open.has('finance-advanced') ? 'open' : ''}><summary>${language === 'ja' ? '年齢ごとに調整' : 'Add age based adjustments'}</summary><div class="mm-bands">${draft.bands.map((b, i) => bandFields(b, i, c, draft.currency)).join('')}</div><button type="button" class="mm-add">＋ ${c.addBand}</button></details></section><button class="mm-save" type="submit" ${busy ? 'disabled' : ''}>${c.save}</button><p role="status" aria-live="polite" class="mm-message">${escape(message)}</p></form><details class="mm-method"><summary>${c.details}</summary><p>${escape(c.provisionalAge)} ${escape(c.expectancy)} <a href="${LIFE_SOURCE_URL}" target="_blank" rel="noreferrer">${c.source}</a></p><p>${language === 'ja' ? '時間は入力値からの概算です。資産は税引後リターンを入力し、現在価値で試算します。' : 'Time values are estimates from your inputs. Asset estimates use your after-tax return and today’s money.'}</p></details></main>`;
    if (busy)
      root
        .querySelectorAll<
          HTMLInputElement | HTMLSelectElement | HTMLButtonElement
        >('input,select,button')
        .forEach((el) => (el.disabled = true));
    root
      .querySelectorAll<HTMLDetailsElement>('details[data-key]')
      .forEach((d) =>
        d.addEventListener('toggle', () =>
          d.open ? open.add(d.dataset.key!) : open.delete(d.dataset.key!),
        ),
      );
    const form = root.querySelector('form')!;
    form.addEventListener('input', () => collect(form));
    form.addEventListener('focusin', (event) => {
      const input = event.target as HTMLInputElement;
      if (!input.matches('[data-amount]')) return;
      const parsed = parseAmountDraft(input.value);
      if (parsed !== null) {
        input.value = parsed;
        collect(form);
      }
    });
    form.addEventListener('focusout', (event) => {
      const input = event.target as HTMLInputElement;
      if (input.matches('[data-amount]')) {
        input.value = formatAmountDraft(input.value);
        collect(form);
      }
    });
    root
      .querySelectorAll<HTMLButtonElement>('[data-return]')
      .forEach((button) =>
        button.addEventListener('click', () => {
          collect(form);
          returnChoice = button.dataset.return as '0' | '2' | '4' | 'custom';
          if (returnChoice !== 'custom') draft.returnPct = returnChoice;
          render();
          root.querySelector<HTMLInputElement>('[name="returnPct"]')?.focus();
        }),
      );
    form.addEventListener('change', (event) => {
      collect(form);
      if (
        event.target instanceof HTMLSelectElement &&
        event.target.name === 'currency'
      )
        render();
    });
    root
      .querySelector<HTMLSelectElement>('[name=language]')!
      .addEventListener('change', (e) => {
        collect(form);
        language = (e.currentTarget as HTMLSelectElement).value as Language;
        render();
      });
    root.querySelector('.mm-add')?.addEventListener('click', () => {
      collect(form);
      const draftAge = nullable(draft.age);
      const currentAge = Math.floor(
        draftAge !== null && Number.isFinite(draftAge)
          ? draftAge
          : (summary()?.currentAge ?? 0),
      );
      const lastScheduledAge = Math.max(
        0,
        ...draft.bands.map((b) => Number(b.fromAge) || 0),
      );
      draft.bands.push({
        fromAge: String(
          Math.min(
            MAX_PROJECTION_AGE,
            Math.max(currentAge + 1, lastScheduledAge + 1),
          ),
        ),
        annualInflow: '0',
        annualOutflow: '',
      });
      open.add('finance');
      open.add('finance-advanced');
      render();
    });
    form.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const index = target.dataset.remove;
      if (index !== undefined) {
        collect(form);
        draft.bands.splice(Number(index), 1);
        render();
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void submit(form);
    });
  }
  function collect(form: HTMLFormElement) {
    const d = new FormData(form);
    draft.age = String(d.get('age') ?? '');
    draft.peopleHours = String(d.get('peopleHours') ?? '');
    draft.workHours = String(d.get('workHours') ?? '');
    draft.workEndAge = String(d.get('workEndAge') ?? '');
    draft.assets = String(d.get('assets') ?? '');
    draft.returnPct = String(d.get('returnPct') ?? '');
    draft.inflation = String(d.get('inflation') ?? '');
    draft.netFlow = String(d.get('netFlow') ?? '');
    draft.currency = String(d.get('currency') ?? draft.currency);
    draft.bands = draft.bands.map((_, i) => ({
      fromAge: String(d.get(`fromAge-${i}`) ?? ''),
      annualInflow: String(d.get(`net-${i}`) ?? ''),
      annualOutflow: '',
    }));
  }
  async function submit(form: HTMLFormElement) {
    collect(form);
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
    };
    const financeComplete =
      assetValue !== null &&
      draft.returnPct.trim() !== '' &&
      returnChoice !== null &&
      netValue !== null &&
      bandValues.every((v) => v !== null) &&
      draft.bands.every((b) => b.fromAge !== '' && b.annualInflow !== '');
    const birthDate =
      draft.age.trim() === ''
        ? null
        : saved.current &&
            (Number(draft.age) === initialAge ||
              ageFromBirthDate(saved.current.birthDate, options.today()) ===
                Number(draft.age))
          ? saved.current.birthDate
          : birthDateForAge(Number(draft.age), options.today());
    const next =
      financeComplete && birthDate && isCurrencyCode(draft.currency)
        ? validateSettings(
            {
              birthDate,
              language,
              peopleHoursPerWeek: nullable(draft.peopleHours),
              workHoursPerWeek: nullable(draft.workHours),
              workEndAge: nullable(draft.workEndAge),
              finance,
              currency: draft.currency,
            },
            options.today(),
          )
        : null;
    if (!next) {
      message = t().invalid;
      const section =
        !birthDate || !isBirthDate(birthDate, options.today())
          ? 'profile'
          : !validTimeDraft(draft)
            ? 'time'
            : 'finance';
      open.add(section);
      render();
      const target =
        section === 'finance' && draft.assets.trim() === ''
          ? root.querySelector<HTMLInputElement>('[name="assets"]')
          : section === 'finance' && draft.returnPct.trim() === ''
            ? root.querySelector<HTMLButtonElement>('[data-return]')
            : section === 'profile'
              ? root.querySelector<HTMLInputElement>('[name="age"]')
              : section === 'time'
                ? root.querySelector<HTMLInputElement>(
                    `[name="${invalidTimeField(draft)}"]`,
                  )
                : (root.querySelector<HTMLInputElement>('[name="assets"]') ??
                  root.querySelector<HTMLInputElement>('[name^="fromAge-"]'));
      target?.focus();
      return;
    }
    busy = true;
    render();
    try {
      await options.save(next);
      saved.current = next;
      message = t().saved;
    } catch {
      message = t().failed;
    } finally {
      busy = false;
      render();
    }
  }
  function summary() {
    return saved.current &&
      isBirthDate(saved.current.birthDate, options.today())
      ? calculateProjection(saved.current, options.today())
      : null;
  }
  function refresh() {
    const p = summary();
    const number = new Intl.NumberFormat(
      language === 'ja' ? 'ja-JP' : 'en-US',
      { maximumFractionDigits: 0 },
    );
    const section = root.querySelector('.mm-cards');
    const currency =
      saved.current?.currency && isCurrencyCode(saved.current.currency)
        ? saved.current.currency
        : 'JPY';
    if (section)
      section.outerHTML = cardsMarkup(p, number, t(), language, currency);
    const result = root.querySelector('.mm-finance-result');
    if (result)
      result.outerHTML = p?.finance
        ? financeResult(p.finance, language, t(), currency)
        : '';
  }
  render();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
  window.addEventListener('pageshow', refresh);
}

function cardsMarkup(
  p: ReturnType<typeof calculateProjection> | null,
  fmt: Intl.NumberFormat,
  c: Copy,
  language: Language,
  currency: string,
) {
  const ended = p?.remainingDays === 0;
  return `<section class="mm-cards" aria-label="${c.title}">${card(c.people, p?.peopleHours == null ? '—' : fmt.format(p.peopleHours), language === 'ja' ? '時間' : 'hours', ended ? c.periodEnded : c.peopleHours)}${card(c.work, p?.workHours == null ? '—' : fmt.format(p.workHours), language === 'ja' ? '時間' : 'hours', ended ? c.periodEnded : c.workHours)}${card(c.money, p?.finance ? compactCurrency(p.finance.endBalance, language) : '—', `${currency} ${language === 'ja' ? '現在価値' : 'today'}`, ended && p?.finance ? c.currentAssets : c.endBalance)}</section>`;
}
function card(title: string, value: string, unit: string, subtitle: string) {
  return `<article class="mm-card"><span>${escape(title)}</span><strong>${escape(value)}</strong><small class="mm-unit">${escape(unit)}</small><small class="mm-caption">${escape(subtitle)}</small></article>`;
}
function numberField(
  name: string,
  label: string,
  value: string,
  min: string,
  max?: string,
) {
  return `<label>${escape(label)}<input name="${name}" type="number" inputmode="decimal" min="${min}" ${max ? `max="${max}"` : ''} step="any" value="${escape(value)}"></label>`;
}
function amountField(name: string, label: string, value: string) {
  return `<label>${escape(label)}<input data-amount name="${name}" type="text" inputmode="numeric" autocomplete="off" value="${escape(formatAmountDraft(value))}"></label>`;
}
function signedAmountField(
  name: string,
  label: string,
  value: string,
  hint: string,
) {
  return `<label>${escape(label)}<input data-amount name="${name}" type="text" inputmode="text" autocomplete="off" value="${escape(formatAmountDraft(value))}"><small>${escape(hint)}</small></label>`;
}
function returnPicker(
  choice: '0' | '2' | '4' | 'custom' | null,
  value: string,
  label: string,
  language: Language,
) {
  return `<fieldset class="mm-return"><legend>${escape(label)}</legend><div class="mm-return-options" role="group" aria-label="${escape(label)}">${(['0', '2', '4', 'custom'] as const).map((v) => `<button type="button" data-return="${v}" aria-pressed="${choice === v}" class="${choice === v ? 'selected' : ''}">${v === 'custom' ? (language === 'ja' ? '手入力' : 'Custom') : `${v}%`}</button>`).join('')}</div>${choice === 'custom' ? numberField('returnPct', language === 'ja' ? '税引後リターン（%）' : 'After-tax return (%)', value, String(MIN_FINANCE_RATE_PCT), String(MAX_FINANCE_RATE_PCT)) : `<input type="hidden" name="returnPct" value="${choice ?? ''}">`}</fieldset>`;
}
function bandFields(b: DraftBand, i: number, c: Copy, currency: string) {
  return `<fieldset class="mm-band"><legend>${escape(c.fromAge)} ${i + 1}</legend>${numberField(`fromAge-${i}`, c.fromAge, b.fromAge, '0', String(MAX_PROJECTION_AGE))}${signedAmountField(`net-${i}`, `${c.netFlow.replace(/\s*\([^)]*\)/, '')} (${escape(currency)})`, b.annualInflow, c.signedHint)}<button type="button" data-remove="${i}" aria-label="${c.remove}">${c.remove}</button></fieldset>`;
}
function financeResult(
  finance: NonNullable<ReturnType<typeof calculateProjection>['finance']>,
  language: Language,
  c: Copy,
  currency: string,
) {
  const ages = new Intl.NumberFormat(language === 'ja' ? 'ja-JP' : 'en-US', {
    maximumFractionDigits: 2,
  });
  const short =
    finance.firstShortfallAge === null
      ? '—'
      : ages.format(finance.firstShortfallAge);
  const rows = finance.points
    .map(
      (p) =>
        `<tr><th scope="row">${ages.format(p.age)}</th><td>${formatCurrency(Math.round(p.balance), language, currency)}</td></tr>`,
    )
    .join('');
  return `<section class="mm-finance-result">${finance.firstShortfallAge === null ? '' : `<p>${c.shortfall}<strong>${short}</strong></p>`}<details><summary>${c.trajectory}</summary><div class="mm-table-wrap"><table><thead><tr><th>${c.age}</th><th>${escape(c.balance.replace(/円|JPY/g, currency))}</th></tr></thead><tbody>${rows}</tbody></table></div></details></section>`;
}
function nullable(value: string): number | null {
  return value.trim() === '' ? null : Number(value);
}
function validTimeDraft(draft: Draft): boolean {
  const people = nullable(draft.peopleHours);
  const work = nullable(draft.workHours);
  const endAge = nullable(draft.workEndAge);
  const validHours = (value: number | null) =>
    value === null || (Number.isFinite(value) && value >= 0 && value <= 168);
  return (
    validHours(people) &&
    validHours(work) &&
    (people === null || work === null || people + work <= 168) &&
    (endAge === null ||
      (Number.isInteger(endAge) && endAge >= 0 && endAge <= MAX_PROJECTION_AGE))
  );
}
function invalidTimeField(draft: Draft): string {
  const people = nullable(draft.peopleHours);
  const work = nullable(draft.workHours);
  const endAge = nullable(draft.workEndAge);
  if (
    people !== null &&
    (!Number.isFinite(people) || people < 0 || people > 168)
  )
    return 'peopleHours';
  if (work !== null && (!Number.isFinite(work) || work < 0 || work > 168))
    return 'workHours';
  if (endAge !== null && (!Number.isInteger(endAge) || endAge < 0))
    return 'workEndAge';
  return 'workHours';
}
function escape(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
}

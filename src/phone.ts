import {
  calculateProjection,
  LIFE_DATA_YEAR,
  LIFE_EXPECTANCY,
  LIFE_SOURCE_URL,
} from './projection';
import {
  MAX_FINANCE_RATE_PCT,
  MAX_FINANCE_YEN,
  MAX_PROJECTION_AGE,
  MIN_FINANCE_RATE_PCT,
  type FinanceSettings,
} from './finance';
import { validateSettings, type Language, type Settings } from './settings';
import { isBirthDate } from './calendar';
import './phone.css';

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
    assets: '現在の金融資産（円）',
    returnPct: '名目リターン（年率・%）',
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
      '入力内容を確認してください。時間は0〜168時間、年齢帯の年齢は重複できません。',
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
    assets: 'Current financial assets (JPY)',
    returnPct: 'Nominal return (annual, %)',
    inflation: 'Inflation (annual, %)',
    ageBand: 'Annual cash flow by age (today’s JPY)',
    fromAge: 'Starting age',
    inflow: 'Inflow',
    outflow: 'Outflow',
    addBand: 'Add age band',
    remove: 'Remove',
    save: 'Save settings',
    saved: 'Saved.',
    invalid: 'Check your entries. Age bands cannot repeat an age.',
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
  },
};
type DraftBand = {
  fromAge: string;
  annualInflow: string;
  annualOutflow: string;
};
type Draft = {
  birthDate: string;
  peopleHours: string;
  workHours: string;
  workEndAge: string;
  assets: string;
  returnPct: string;
  inflation: string;
  bands: DraftBand[];
  financeEnabled: boolean;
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
  const saved = { current: options.settings };
  const draft: Draft = {
    birthDate: options.settings?.birthDate ?? '',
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
    returnPct: options.settings?.finance
      ? String(options.settings.finance.annualReturnPct)
      : '',
    inflation: options.settings?.finance
      ? String(options.settings.finance.inflationPct)
      : '',
    bands: options.settings?.finance
      ? options.settings.finance.bands.map((b) => ({
          fromAge: String(b.fromAge),
          annualInflow: String(b.annualInflow),
          annualOutflow: String(b.annualOutflow),
        }))
      : [],
    financeEnabled: !!options.settings?.finance,
  };
  let busy = false,
    message = '';
  const open = new Set<string>();
  const t = () => copy[language];
  function render() {
    const c = t();
    document.documentElement.lang = language;
    const p = summary();
    const fmt = new Intl.NumberFormat(language === 'ja' ? 'ja-JP' : 'en-US', {
      maximumFractionDigits: 0,
    });
    const cards = cardsMarkup(p, fmt, c, language);
    root.innerHTML = `<main class="mm-phone"><header><h1>${c.title}</h1><label class="mm-language"><span class="sr-only">${c.language}</span><select name="language"><option value="ja" ${language === 'ja' ? 'selected' : ''}>日本語</option><option value="en" ${language === 'en' ? 'selected' : ''}>English</option></select></label></header>${cards}${p?.finance ? financeResult(p.finance, language, c, fmt) : ''}<form novalidate><details data-key="profile" ${open.has('profile') ? 'open' : ''}><summary>${c.profile}</summary><label>${c.birth}<input name="birthDate" type="date" value="${escape(draft.birthDate)}" required></label></details><details data-key="time" ${open.has('time') ? 'open' : ''}><summary>${c.time}</summary><fieldset><legend>${c.people}</legend>${numberField('peopleHours', c.hoursWeek, draft.peopleHours, '0', '168')}</fieldset><fieldset><legend>${c.work}</legend>${numberField('workHours', c.hoursWeek, draft.workHours, '0', '168')}${numberField('workEndAge', c.endAge, draft.workEndAge, '0', String(MAX_PROJECTION_AGE))}</fieldset></details><details data-key="finance" ${open.has('finance') ? 'open' : ''}><summary>${c.finance}</summary><label class="mm-toggle"><input name="financeEnabled" type="checkbox" ${draft.financeEnabled ? 'checked' : ''}>${c.optional}</label><p class="mm-note">${language === 'ja' ? '基準年齢時点の資産を、現在の円で試算します。設定するまで金額は表示しません。' : 'The benchmark-age balance is shown in today’s JPY. No estimate appears until you enter assumptions.'}</p><div class="mm-finance-fields" ${draft.financeEnabled ? '' : 'hidden'}>${numberField('assets', c.assets, draft.assets, '0', String(MAX_FINANCE_YEN))}${numberField('returnPct', c.returnPct, draft.returnPct, String(MIN_FINANCE_RATE_PCT), String(MAX_FINANCE_RATE_PCT))}${numberField('inflation', c.inflation, draft.inflation, String(MIN_FINANCE_RATE_PCT), String(MAX_FINANCE_RATE_PCT))}<h3>${c.ageBand}</h3><div class="mm-bands">${draft.bands.map((b, i) => bandFields(b, i, c)).join('')}</div><button type="button" class="mm-add">＋ ${c.addBand}</button></div></details><button class="mm-save" type="submit" ${busy ? 'disabled' : ''}>${c.save}</button><p role="status" aria-live="polite" class="mm-message">${escape(message)}</p></form><details class="mm-method"><summary>${c.details}</summary><p>${escape(c.expectancy)} <a href="${LIFE_SOURCE_URL}" target="_blank" rel="noreferrer">${c.source}</a></p><p>${language === 'ja' ? '時間は週あたりの設定値を基準年齢まで積算した概算です。資産は現在の円換算で、年齢区間の終わりに入出金を反映します。資産不足への借入金利は含めません。' : 'Weekly time inputs are projected to the benchmark age. Asset values use today’s JPY, with cash flows applied at the end of each age interval. No loan interest is assumed for deficits.'}</p></details></main>`;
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
    if (!draft.birthDate)
      root.querySelector<HTMLDetailsElement>('[data-key="profile"]')!.open =
        true;
    const form = root.querySelector('form')!;
    form.addEventListener('input', () => collect(form));
    form.addEventListener('change', () => {
      collect(form);
      const field = root.querySelector<HTMLElement>('.mm-finance-fields');
      if (field) field.hidden = !draft.financeEnabled;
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
      const age = summary()?.currentAge;
      draft.bands.push({
        fromAge: String(Math.floor(age ?? 0)),
        annualInflow: '',
        annualOutflow: '',
      });
      open.add('finance');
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
    draft.birthDate = String(d.get('birthDate') ?? '');
    draft.peopleHours = String(d.get('peopleHours') ?? '');
    draft.workHours = String(d.get('workHours') ?? '');
    draft.workEndAge = String(d.get('workEndAge') ?? '');
    draft.assets = String(d.get('assets') ?? '');
    draft.returnPct = String(d.get('returnPct') ?? '');
    draft.inflation = String(d.get('inflation') ?? '');
    draft.financeEnabled = d.get('financeEnabled') === 'on';
    draft.bands = draft.bands.map((_, i) => ({
      fromAge: String(d.get(`fromAge-${i}`) ?? ''),
      annualInflow: String(d.get(`inflow-${i}`) ?? ''),
      annualOutflow: String(d.get(`outflow-${i}`) ?? ''),
    }));
  }
  async function submit(form: HTMLFormElement) {
    collect(form);
    const bands = draft.bands.map((b) => ({
      fromAge: Number(b.fromAge),
      annualInflow: Number(b.annualInflow),
      annualOutflow: Number(b.annualOutflow),
    }));
    const finance: FinanceSettings | null = draft.financeEnabled
      ? {
          assets: Number(draft.assets),
          annualReturnPct: Number(draft.returnPct),
          inflationPct: Number(draft.inflation),
          bands,
        }
      : null;
    const financeComplete =
      !draft.financeEnabled ||
      (draft.assets.trim() !== '' &&
        draft.returnPct.trim() !== '' &&
        draft.inflation.trim() !== '' &&
        draft.bands.every(
          (b) =>
            b.fromAge !== '' && b.annualInflow !== '' && b.annualOutflow !== '',
        ));
    const next = financeComplete
      ? validateSettings(
          {
            birthDate: draft.birthDate,
            language,
            peopleHoursPerWeek: nullable(draft.peopleHours),
            workHoursPerWeek: nullable(draft.workHours),
            workEndAge: nullable(draft.workEndAge),
            finance,
          },
          options.today(),
        )
      : null;
    if (!next) {
      message = t().invalid;
      const section = !isBirthDate(draft.birthDate, options.today())
        ? 'profile'
        : !validTimeDraft(draft)
          ? 'time'
          : 'finance';
      open.add(section);
      render();
      const target =
        section === 'profile'
          ? root.querySelector<HTMLInputElement>('[name="birthDate"]')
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
    if (section) section.outerHTML = cardsMarkup(p, number, t(), language);
    const result = root.querySelector('.mm-finance-result');
    if (result)
      result.outerHTML = p?.finance
        ? financeResult(p.finance, language, t(), number)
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
) {
  const ended = p?.remainingDays === 0;
  return `<section class="mm-cards" aria-label="${c.title}">${card(c.people, p?.peopleHours == null ? '—' : fmt.format(p.peopleHours), language === 'ja' ? '時間' : 'hours', ended ? c.periodEnded : c.peopleHours)}${card(c.work, p?.workHours == null ? '—' : fmt.format(p.workHours), language === 'ja' ? '時間' : 'hours', ended ? c.periodEnded : c.workHours)}${card(c.money, p?.finance ? compactMoney(p.finance.endBalance, language) : '—', language === 'ja' ? '円（現在価値）' : 'JPY today', ended && p?.finance ? c.currentAssets : c.endBalance)}</section>`;
}
function card(title: string, value: string, unit: string, subtitle: string) {
  return `<article class="mm-card"><span>${escape(title)}</span><strong>${escape(value)}</strong><small class="mm-unit">${escape(unit)}</small><small class="mm-caption">${escape(subtitle)}</small></article>`;
}
function compactMoney(value: number, language: Language) {
  return new Intl.NumberFormat(language === 'ja' ? 'ja-JP' : 'en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Math.round(value));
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
function bandFields(b: DraftBand, i: number, c: Copy) {
  return `<fieldset class="mm-band"><legend>${c.fromAge} ${i + 1}</legend>${numberField(`fromAge-${i}`, c.fromAge, b.fromAge, '0', String(MAX_PROJECTION_AGE))}${numberField(`inflow-${i}`, c.inflow, b.annualInflow, '0', String(MAX_FINANCE_YEN))}${numberField(`outflow-${i}`, c.outflow, b.annualOutflow, '0', String(MAX_FINANCE_YEN))}<button type="button" data-remove="${i}" aria-label="${c.remove}">${c.remove}</button></fieldset>`;
}
function financeResult(
  finance: NonNullable<ReturnType<typeof calculateProjection>['finance']>,
  language: Language,
  c: Copy,
  fmt: Intl.NumberFormat,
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
        `<tr><th scope="row">${ages.format(p.age)}</th><td>${fmt.format(Math.round(p.balance))}</td></tr>`,
    )
    .join('');
  return `<section class="mm-finance-result">${finance.firstShortfallAge === null ? '' : `<p>${c.shortfall}<strong>${short}</strong></p>`}<details><summary>${c.trajectory}</summary><div class="mm-table-wrap"><table><thead><tr><th>${c.age}</th><th>${c.balance}</th></tr></thead><tbody>${rows}</tbody></table></div></details></section>`;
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

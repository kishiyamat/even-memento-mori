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
  SPENDING_RECIPIENTS,
  type SpendingRecipient,
  type PlannedSpending,
  getPlannedSpending,
} from './finance';
import {
  getPeopleFrequency,
  PEOPLE_FREQUENCIES,
  validateSettings,
  type Language,
  type PeopleFrequency,
  type Settings,
  type LovedOne,
} from './settings';
import { getLifeTableDefaults } from './life-table';
import {
  getLovedOneAssumptions,
  LOVED_ONE_RELATIONS,
  normalizeInitials,
} from './loved-ones';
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
import { openAgePicker } from './age-picker';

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
  peopleWeeks: string;
  peopleUnset: string;
  peopleFrequencyLabel: string;
  peopleFrequencyHint: string;
  legacyFrequencyHint: string;
  frequencyNames: Record<PeopleFrequency | '', string>;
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
  parentSection: string;
  inheritance: string;
  eventAge: string;
  eventAgeHint: string;
  inheritanceHint: string;
  excludedInheritance: string;
  baseline: string;
  withInheritance: string;
  inheritanceAmountLabel: string;
  balanceHeader: string;
  finalBalance: string;
  invalidInheritanceEvent: string;
  addSpending: string;
  recipient: string;
  whatPay: string;
  selfFundedHint: string;
  recipientHint: string;
  invalidSpending: string;
  initials: string;
  relationship: string;
  personAge: string;
  addLovedOne: string;
  relationNames: Record<string, string>;
  personAdvanced: string;
  meanAge: string;
  deviation: string;
  lifespanMean: string;
  personValidation: string;
  expectedWeeks: string;
  range: string;
  sharedFrequency: string;
  livesSource: string;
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
    peopleWeeks: '基準日まで',
    peopleFrequencyHint:
      '普段の頻度から、基準日までに一緒に過ごせる週数を見積もります。',
    peopleUnset: '未設定',
    peopleFrequencyLabel: '一緒に過ごす頻度',
    legacyFrequencyHint:
      '以前の時間設定を「毎週」として扱っています。保存するとこの頻度に更新されます。',
    frequencyNames: {
      '': '未設定',
      weekly: '毎週',
      biweekly: '2週間に1回',
      monthly: '月1回',
      quarterly: '3か月に1回',
      annually: '年1回',
      none: '予定なし',
    },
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
    parentSection: '大切な人への支出と相続',
    inheritance: '受け取る相続額（手取り見込み）',
    eventAge: 'あなたの年齢',
    eventAgeHint:
      'いまの年齢は今日として計算します。予定は今日から基準年齢までを対象にします。',
    inheritanceHint:
      '親御さん自身が使う予定のお金も考慮し、受け取る手取り額を入力します。',
    excludedInheritance: '相続を含まない試算',
    baseline: '相続なし',
    withInheritance: '相続あり',
    inheritanceAmountLabel: '手取り額',
    balanceHeader: '資産額',
    finalBalance: '基準年齢時点の資産',
    invalidInheritanceEvent:
      '相続は、年齢（0〜120）と正の金額を両方入力するか、両方空欄にしてください。',
    addSpending: '支出予定を追加',
    recipient: '支出先',
    whatPay: '負担額',
    selfFundedHint:
      '支出は相続と切り離して、ご自身のお金で負担する予定額を入力してください。名前は入力不要です。上司・部下など、あなたにとって大切な人も選べます。',
    recipientHint: '友人・大切な人には、上司や部下なども含まれます。',
    invalidSpending:
      '各支出予定に支出先、年齢（0〜120）、正の金額を入力してください。',
    initials: 'イニシャル',
    relationship: '関係',
    personAge: '現在の年齢',
    addLovedOne: '大切な人を追加',
    relationNames: {
      parent: '親',
      child: '子',
      partner: 'パートナー',
      friend: '友人',
      family: '家族',
      colleague: '同僚',
      other: 'その他',
    },
    personAdvanced: '寿命の前提を調整',
    meanAge: '平均寿命（歳）',
    deviation: '標準偏差（年）',
    lifespanMean: '想定寿命の平均（歳）',
    personValidation:
      '各行にイニシャル・関係・年齢を入力してください。イニシャルは英字3文字までです。',
    expectedWeeks: '一緒に過ごせる見込み',
    range: '約68%の範囲',
    sharedFrequency: '頻度は全員に共通です。',
    livesSource: '日本の生命表データを基準にした概算です。',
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
    peopleWeeks: 'To benchmark',
    peopleFrequencyHint:
      'Estimates the weeks you’ll spend together at this frequency.',
    peopleUnset: 'Not set',
    peopleFrequencyLabel: 'How often you spend time together',
    legacyFrequencyHint:
      'Your previous hours setting is treated as weekly. Saving updates it to this frequency.',
    frequencyNames: {
      '': 'Not set',
      weekly: 'Weekly',
      biweekly: 'Every 2 weeks',
      monthly: 'Monthly',
      quarterly: 'Every 3 months',
      annually: 'Annually',
      none: 'No plans',
    },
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
    parentSection: 'Spending for loved ones and inheritance',
    inheritance: 'Estimated net inheritance received',
    eventAge: 'Your age',
    eventAgeHint:
      'Your current age means today. The estimate covers events from today through the benchmark age.',
    inheritanceHint:
      'Estimate what you would receive after allowing for your parent’s own planned spending.',
    excludedInheritance: 'Estimate excludes inheritance',
    baseline: 'Without inheritance',
    withInheritance: 'With inheritance',
    inheritanceAmountLabel: 'Net amount received',
    balanceHeader: 'Balance',
    finalBalance: 'Assets at benchmark age',
    invalidInheritanceEvent:
      'For inheritance, enter both an age (0–120) and a positive amount, or leave both blank.',
    addSpending: 'Add planned spending',
    recipient: 'Recipient',
    whatPay: 'Amount you’ll pay',
    selfFundedHint:
      'Set each amount freely, independent of inheritance. Enter only what you plan to pay from your own money. No names needed.',
    recipientHint:
      'Friends & people who matter includes a boss, supervisor, or direct report.',
    invalidSpending:
      'For every spending row, choose a recipient and enter an age (0–120) and a positive amount.',
    initials: 'Initials',
    relationship: 'Relationship',
    personAge: 'Current age',
    addLovedOne: 'Add a loved one',
    relationNames: {
      parent: 'Parent',
      child: 'Child',
      partner: 'Partner',
      friend: 'Friend',
      family: 'Family',
      colleague: 'Colleague',
      other: 'Other',
    },
    personAdvanced: 'Adjust lifespan assumptions',
    meanAge: 'Mean lifespan (years)',
    deviation: 'Standard deviation (years)',
    lifespanMean: 'Mean assumed lifespan (years)',
    personValidation:
      'Complete initials, relationship, and age for each row. Use up to 3 letters.',
    expectedWeeks: 'Estimated weeks together',
    range: 'Approx. 68% range',
    sharedFrequency: 'Frequency is shared across everyone.',
    livesSource: 'Estimates use Japanese life table data as a reference.',
  },
};
type DraftBand = {
  fromAge: string;
  annualInflow: string;
  annualOutflow: string;
};
type Draft = {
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
    age: string;
    meanAge: string;
    standardDeviation: string;
    sourceAge: number | null;
    sourceAgeDate: string | null;
    displayedAge: string;
  }[];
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
    peopleFrequency: options.settings
      ? (getPeopleFrequency(options.settings) ?? '')
      : '',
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
    spending: options.settings?.finance
      ? getPlannedSpending(options.settings.finance).map((item) => ({
          recipient: item.recipient,
          age: String(item.age),
          amount: String(item.amount),
        }))
      : [],
    inheritanceAge: options.settings?.finance?.inheritance
      ? String(options.settings.finance.inheritance.age)
      : '',
    inheritanceAmount: options.settings?.finance?.inheritance
      ? String(options.settings.finance.inheritance.amount)
      : '',
    lovedOnes: (options.settings?.lovedOnes ?? []).map((person) =>
      lovedOneDraft(person, options.today()),
    ),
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
    const peopleCount = saved.current?.lovedOnes?.length ?? 0;
    const cards = cardsMarkup(p, fmt, c, language, currency, peopleCount);
    const existingAge = saved.current
      ? ageFromBirthDate(saved.current.birthDate, options.today())
      : null;
    const profileSummary = `${existingAge === null ? draft.age : existingAge}${c.ageSummary}`;
    const referenceAge = nullable(draft.age) ?? DEFAULT_STARTING_AGE;
    root.innerHTML = `<main class="mm-phone"><header><h1>${c.title}</h1><label class="mm-language"><span class="sr-only">${c.language}</span><select name="language"><option value="ja" ${language === 'ja' ? 'selected' : ''}>日本語</option><option value="en" ${language === 'en' ? 'selected' : ''}>English</option></select></label></header>${cards}${lovedProjectionMarkup(p, c, language, fmt, peopleCount)}${p?.finance ? financeResult(p.finance, p.financeWithInheritance, language, c, currency) : ''}<form novalidate><details data-key="profile" ${open.has('profile') ? 'open' : ''}><summary>${c.profile}<small>${escape(profileSummary)}</small></summary>${ageField('age', c.startingAge, draft.age, false, language)}<p class="mm-note">${escape(c.provisionalAge)}</p></details><details data-key="time" ${open.has('time') ? 'open' : ''}><summary>${c.time}</summary><fieldset><legend>${c.people}</legend>${peopleFrequencyField(draft.peopleFrequency, c)}<p class="mm-note">${escape(c.peopleFrequencyHint)}</p><p class="mm-note">${escape(c.sharedFrequency)}</p><div class="mm-loved-ones">${draft.lovedOnes.map((person, i) => lovedOneFields(person, i, c, language, open)).join('')}</div><button type="button" class="mm-loved-one-add">＋ ${escape(c.addLovedOne)}</button>${saved.current && !('peopleFrequency' in saved.current) && saved.current.peopleHoursPerWeek != null && saved.current.peopleHoursPerWeek > 0 ? `<p class="mm-note">${escape(c.legacyFrequencyHint)}</p>` : ''}</fieldset><fieldset><legend>${c.work}</legend>${numberField('workHours', c.hoursWeek, draft.workHours, '0', '168')}${ageField('workEndAge', c.endAge, draft.workEndAge, true, language)}</fieldset></details><section class="mm-money"><h2>${c.money}</h2><p class="mm-note">${saved.current?.financeRequiresReturnReview ? escape(c.returnReview) : language === 'ja' ? '基準年齢時点の資産を現在価値で試算します。' : 'Shows an estimate in today’s money at the benchmark age.'}</p><label>${escape(c.currency)}<select name="currency">${currencyChoices()
      .map(
        (code) =>
          `<option value="${escape(code)}" ${draft.currency === code ? 'selected' : ''}>${escape(code)}</option>`,
      )
      .join(
        '',
      )}</select></label><p class="mm-note">${escape(c.currencyNote)}</p>${amountField('assets', `${c.assets.replace(/\s*\([^)]*\)/, '')} (${draft.currency})`, draft.assets)}${returnPicker(returnChoice, draft.returnPct, c.returnPct, language)}${numberField('inflation', c.inflation, draft.inflation || '0', String(MIN_FINANCE_RATE_PCT), String(MAX_FINANCE_RATE_PCT))}${signedAmountField('netFlow', `${c.netFlow.replace(/\s*\([^)]*\)/, '')} (${draft.currency})`, draft.netFlow || '0', c.signedHint)}<details class="mm-advanced" data-key="finance-advanced" ${open.has('finance-advanced') ? 'open' : ''}><summary>${language === 'ja' ? '年齢ごとに調整' : 'Add age based adjustments'}</summary><div class="mm-bands">${draft.bands.map((b, i) => bandFields(b, i, c, draft.currency, language)).join('')}</div><button type="button" class="mm-add">＋ ${c.addBand}</button></details><details class="mm-parent-events" data-key="parent-events" ${open.has('parent-events') ? 'open' : ''}><summary>${escape(c.parentSection)}</summary><p class="mm-note">${escape(c.selfFundedHint)} ${escape(c.eventAgeHint)}</p><div class="mm-spending-rows">${draft.spending.map((row, i) => spendingFields(row, i, c, draft.currency, language)).join('')}</div><button type="button" class="mm-spending-add">＋ ${escape(c.addSpending)}</button><p class="mm-note">${escape(c.recipientHint)}</p>${eventFields('inheritance', c.inheritance, draft.inheritanceAge, draft.inheritanceAmount, c, draft.currency, language)}<p class="mm-note">${escape(c.inheritanceHint)}</p></details></section><button class="mm-save" type="submit" ${busy ? 'disabled' : ''}>${c.save}</button><p role="status" aria-live="polite" class="mm-message">${escape(message)}</p></form><details class="mm-method"><summary>${c.details}</summary><p>${escape(c.provisionalAge)} ${escape(c.expectancy)} <a href="${LIFE_SOURCE_URL}" target="_blank" rel="noreferrer">${c.source}</a></p><p>${language === 'ja' ? '時間は入力値からの概算です。資産は税引後リターンを入力し、現在価値で試算します。' : 'Time values are estimates from your inputs. Asset estimates use your after-tax return and today’s money.'}</p></details></main>`;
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
    form.addEventListener('click', (event) => {
      const trigger = (event.target as HTMLElement).closest<HTMLButtonElement>(
        '[data-age-field]',
      );
      const field = trigger?.dataset.ageField;
      if (!trigger || !field) return;
      const input = form.querySelector<HTMLInputElement>(`[name="${field}"]`);
      if (!input) return;
      openAgePicker(root.querySelector<HTMLElement>('.mm-phone')!, {
        label: trigger.dataset.ageLabel!,
        value: input.value,
        referenceAge,
        language,
        optional: trigger.dataset.optional === 'true',
        trigger,
        onAccept: (value) => {
          input.value = value;
          collect(form);
          render();
          root
            .querySelector<HTMLButtonElement>(`[data-age-field="${field}"]`)
            ?.focus();
        },
      });
    });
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
    root.querySelector('.mm-loved-one-add')?.addEventListener('click', () => {
      collect(form);
      draft.lovedOnes.push({
        initials: '',
        relationship: '',
        age: '',
        meanAge: '',
        standardDeviation: '',
        sourceAge: null,
        sourceAgeDate: null,
        displayedAge: '',
      });
      open.add('time');
      render();
      root
        .querySelector<HTMLInputElement>(
          `[name="personInitials-${draft.lovedOnes.length - 1}"]`,
        )
        ?.focus();
    });
    form.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        '[data-remove-loved]',
      );
      if (!button) return;
      collect(form);
      draft.lovedOnes.splice(Number(button.dataset.removeLoved), 1);
      render();
    });
    root.querySelector('.mm-spending-add')?.addEventListener('click', () => {
      collect(form);
      draft.spending.push({ recipient: '', age: '', amount: '' });
      open.add('finance');
      open.add('parent-events');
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
      const spendingIndex = target.dataset.removeSpending;
      if (spendingIndex !== undefined) {
        collect(form);
        draft.spending.splice(Number(spendingIndex), 1);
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
    draft.peopleFrequency = String(d.get('peopleFrequency') ?? '');
    draft.workHours = String(d.get('workHours') ?? '');
    draft.workEndAge = String(d.get('workEndAge') ?? '');
    draft.assets = String(d.get('assets') ?? '');
    draft.returnPct = String(d.get('returnPct') ?? '');
    draft.inflation = String(d.get('inflation') ?? '');
    draft.netFlow = String(d.get('netFlow') ?? '');
    draft.currency = String(d.get('currency') ?? draft.currency);
    draft.spending = draft.spending.map((_, i) => ({
      recipient: String(d.get(`recipient-${i}`) ?? '') as
        SpendingRecipient | '',
      age: String(d.get(`spendingAge-${i}`) ?? ''),
      amount: String(d.get(`spendingAmount-${i}`) ?? ''),
    }));
    draft.inheritanceAge = String(d.get('inheritanceAge') ?? '');
    draft.inheritanceAmount = String(d.get('inheritanceAmount') ?? '');
    draft.lovedOnes = draft.lovedOnes.map((person, i) => ({
      ...person,
      initials: String(d.get(`personInitials-${i}`) ?? ''),
      relationship: String(d.get(`personRelation-${i}`) ?? ''),
      age: String(d.get(`personAge-${i}`) ?? ''),
      meanAge: String(d.get(`personMean-${i}`) ?? ''),
      standardDeviation: String(d.get(`personDeviation-${i}`) ?? ''),
    }));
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
    const spending = draft.spending.map((row) => parseSpending(row));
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
          age,
          ageDate:
            !editedAge && p.sourceAgeDate ? p.sourceAgeDate : options.today(),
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
              peopleHoursPerWeek: saved.current?.peopleHoursPerWeek ?? null,
              peopleFrequency: (draft.peopleFrequency ||
                null) as PeopleFrequency | null,
              workHoursPerWeek: nullable(draft.workHours),
              workEndAge: nullable(draft.workEndAge),
              finance,
              lovedOnes,
              currency: draft.currency,
            },
            options.today(),
          )
        : null;
    if (!next || invalidPersonField) {
      const invalidSpendingRow = spending.findIndex((row) => row === null);
      const invalidParent = invalidSpendingRow >= 0;
      const invalidInheritance = inheritance === null;
      message = invalidPersonField
        ? t().personValidation
        : invalidParent
          ? t().invalidSpending
          : invalidInheritance
            ? t().invalidInheritanceEvent
            : t().invalid;
      const section = invalidPersonField
        ? 'time'
        : !birthDate || !isBirthDate(birthDate, options.today())
          ? 'profile'
          : !validTimeDraft(draft)
            ? 'time'
            : 'finance';
      open.add(section);
      if (
        invalidPersonField === 'personMean' ||
        invalidPersonField === 'personDeviation'
      )
        open.add(`person-advanced-${invalidLovedOne}`);
      if (invalidParent || invalidInheritance) open.add('parent-events');
      render();
      const target = invalidPersonField
        ? root.querySelector<HTMLElement>(
            `[${invalidPersonField === 'personAge' ? 'data-age-field' : 'name'}="${invalidPersonField}-${invalidLovedOne}"]`,
          )
        : invalidParent
          ? spendingInvalidField(
              draft.spending[invalidSpendingRow],
              invalidSpendingRow,
            )
          : invalidInheritance
            ? eventInvalidField('inheritance', draft.inheritanceAge)
            : section === 'finance' && draft.assets.trim() === ''
              ? root.querySelector<HTMLInputElement>('[name="assets"]')
              : section === 'finance' && draft.returnPct.trim() === ''
                ? root.querySelector<HTMLButtonElement>('[data-return]')
                : section === 'profile'
                  ? root.querySelector<HTMLButtonElement>(
                      '[data-age-field="age"]',
                    )
                  : section === 'time'
                    ? invalidTimeField(draft) === 'workEndAge'
                      ? root.querySelector<HTMLButtonElement>(
                          '[data-age-field="workEndAge"]',
                        )
                      : root.querySelector<HTMLInputElement>(
                          `[name="${invalidTimeField(draft)}"]`,
                        )
                    : draft.bands.some(
                          (band) =>
                            band.fromAge.trim() === '' ||
                            !Number.isInteger(Number(band.fromAge)) ||
                            Number(band.fromAge) < 0 ||
                            Number(band.fromAge) > MAX_PROJECTION_AGE,
                        )
                      ? root.querySelector<HTMLButtonElement>(
                          `[data-age-field="fromAge-${draft.bands.findIndex((band) => band.fromAge.trim() === '' || !Number.isInteger(Number(band.fromAge)) || Number(band.fromAge) < 0 || Number(band.fromAge) > MAX_PROJECTION_AGE)}"]`,
                        )
                      : root.querySelector<HTMLInputElement>('[name="assets"]');
      target?.focus();
      return;
    }
    busy = true;
    render();
    try {
      await options.save(next);
      saved.current = next;
      draft.lovedOnes = (next.lovedOnes ?? []).map((person) =>
        lovedOneDraft(person, options.today()),
      );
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
      section.outerHTML = cardsMarkup(
        p,
        number,
        t(),
        language,
        currency,
        saved.current?.lovedOnes?.length ?? 0,
      );
    const result = root.querySelector('.mm-finance-result');
    const trajectoryWasOpen =
      result?.querySelector<HTMLDetailsElement>('[data-key="trajectory"]')
        ?.open ?? open.has('trajectory');
    if (result)
      result.outerHTML = p?.finance
        ? financeResult(
            p.finance,
            p.financeWithInheritance,
            language,
            t(),
            currency,
          )
        : '';
    const trajectory = root.querySelector<HTMLDetailsElement>(
      '[data-key="trajectory"]',
    );
    if (trajectory) {
      trajectory.open = trajectoryWasOpen;
      if (trajectoryWasOpen) open.add('trajectory');
    }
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
  return `<section class="mm-cards" aria-label="${c.title}">${card(c.people, lovedOneCount ? fmt.format(lovedOneCount) : peopleValue, lovedOneCount ? (language === 'ja' ? '人' : 'people') : p?.peopleWeeks == null ? '' : language === 'ja' ? '週' : 'weeks', lovedOneCount ? c.expectedWeeks : peopleContext)}${card(c.work, p?.workHours == null ? '—' : fmt.format(p.workHours), language === 'ja' ? '時間' : 'hours', ended ? c.periodEnded : c.workHours)}${card(c.money, p?.finance ? compactCurrency(p.finance.endBalance, language) : '—', `${currency} ${language === 'ja' ? '現在価値' : 'today'}`, p?.financeWithInheritance ? c.excludedInheritance : ended && p?.finance ? c.currentAssets : c.endBalance)}</section>`;
}
function lovedOneDraft(
  person: LovedOne,
  today: string,
): Draft['lovedOnes'][number] {
  const age = String(getLovedOneAssumptions(person, today).age);
  return {
    initials: person.initials,
    relationship: person.relationship,
    age,
    displayedAge: age,
    sourceAge: person.age,
    sourceAgeDate: person.ageDate,
    meanAge: person.meanAge?.toString() ?? '',
    standardDeviation: person.standardDeviation?.toString() ?? '',
  };
}
function lovedOneInvalidField(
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
function lovedOneFields(
  person: Draft['lovedOnes'][number],
  i: number,
  c: Copy,
  language: Language,
  open: Set<string>,
) {
  const relation = LOVED_ONE_RELATIONS.map(
    (r) =>
      `<option value="${r}" ${person.relationship === r ? 'selected' : ''}>${escape(c.relationNames[r])}</option>`,
  ).join('');
  const age = nullable(person.age);
  const defaults =
    age === null
      ? null
      : getLifeTableDefaults(Math.min(age, MAX_PROJECTION_AGE));
  const defaultMean = defaults
    ? (
        defaults.meanAge + Math.max(0, Number(age) - MAX_PROJECTION_AGE)
      ).toFixed(2)
    : '';
  return `<article class="mm-loved-row"><div class="mm-loved-row__head"><strong>${escape(person.initials || c.people)}</strong><button type="button" class="mm-remove-loved" data-remove-loved="${i}">${escape(c.remove)}</button></div><label>${escape(c.initials)}<input name="personInitials-${i}" type="text" maxlength="12" autocomplete="off" value="${escape(person.initials)}" placeholder="K.T." aria-describedby="loved-hint-${i}"></label><small class="mm-note" id="loved-hint-${i}">${language === 'ja' ? '英字1〜3文字のイニシャルを使います。' : 'Use 1–3 letters for initials.'}</small><label>${escape(c.relationship)}<select name="personRelation-${i}"><option value="">${escape(c.peopleUnset)}</option>${relation}</select></label>${ageField(`personAge-${i}`, c.personAge, person.age, false, language)}<details class="mm-person-advanced" data-key="person-advanced-${i}" ${open.has(`person-advanced-${i}`) ? 'open' : ''}><summary>${escape(c.personAdvanced)}</summary>${`<label>${escape(c.lifespanMean)}<input name="personMean-${i}" type="number" inputmode="decimal" min="${person.age || 0}" max="150" step="any" value="${escape(person.meanAge)}" placeholder="${defaultMean}"></label>`}${`<label>${escape(c.deviation)}<input name="personDeviation-${i}" type="number" inputmode="decimal" min="0" max="50" step="any" value="${escape(person.standardDeviation)}" placeholder="${defaults?.standardDeviation ?? ''}"></label>`}<p class="mm-note">${language === 'ja' ? '空欄には年齢別の初期値が適用されます。' : 'Blank fields use defaults for the current age.'}</p></details></article>`;
}
function lovedProjectionMarkup(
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
function card(title: string, value: string, unit: string, subtitle: string) {
  return `<article class="mm-card"><span>${escape(title)}</span><strong>${escape(value)}</strong><small class="mm-unit">${escape(unit)}</small><small class="mm-caption">${escape(subtitle)}</small></article>`;
}
function peopleFrequencyField(value: string, c: Copy) {
  const options = ['', ...PEOPLE_FREQUENCIES]
    .map(
      (frequency) =>
        `<option value="${frequency}" ${frequency === value ? 'selected' : ''}>${escape(c.frequencyNames[frequency as PeopleFrequency | ''])}</option>`,
    )
    .join('');
  return `<label>${escape(c.peopleFrequencyLabel)}<select name="peopleFrequency">${options}</select></label>`;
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
function ageField(
  name: string,
  label: string,
  value: string,
  optional: boolean,
  language: Language,
) {
  const selected = value.trim()
    ? `${value}${language === 'ja' ? '歳' : ''}`
    : language === 'ja'
      ? '未設定'
      : 'Not set';
  const accessibleLabel = `${label} (${selected})`;
  return `<label class="mm-age-field"><span>${escape(label)}</span><input type="hidden" name="${name}" value="${escape(value)}"><button type="button" class="mm-age-trigger" data-age-field="${name}" data-age-label="${escape(label)}" data-optional="${optional}" aria-haspopup="dialog" aria-label="${escape(accessibleLabel)}">${escape(selected)}</button></label>`;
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
function bandFields(
  b: DraftBand,
  i: number,
  c: Copy,
  currency: string,
  language: Language,
) {
  return `<fieldset class="mm-band"><legend>${escape(c.fromAge)} ${i + 1}</legend>${ageField(`fromAge-${i}`, c.fromAge, b.fromAge, false, language)}${signedAmountField(`net-${i}`, `${c.netFlow.replace(/\s*\([^)]*\)/, '')} (${escape(currency)})`, b.annualInflow, c.signedHint)}<button type="button" data-remove="${i}" aria-label="${c.remove}">${c.remove}</button></fieldset>`;
}
function eventFields(
  prefix: 'inheritance',
  label: string,
  age: string,
  amount: string,
  c: Copy,
  currency: string,
  language: Language,
) {
  return `<fieldset class="mm-event"><legend>${escape(label)}</legend>${ageField(`${prefix}Age`, c.eventAge, age, true, language)}${amountField(`${prefix}Amount`, `${c.inheritanceAmountLabel} (${escape(currency)})`, amount)}</fieldset>`;
}
function spendingFields(
  row: Draft['spending'][number],
  index: number,
  c: Copy,
  currency: string,
  language: Language,
) {
  const destinations: Record<SpendingRecipient, string> =
    language === 'ja'
      ? {
          parent: '親',
          child: '子ども',
          partner: '恋人・パートナー',
          friend: '友人・大切な人',
        }
      : {
          parent: 'Parents',
          child: 'Children',
          partner: 'Partner',
          friend: 'Friends & people who matter',
        };
  return `<fieldset class="mm-event mm-spending-row"><legend>${language === 'ja' ? '支出予定' : 'Planned expense'}</legend><label>${escape(c.recipient)}<select name="recipient-${index}"><option value="">${language === 'ja' ? '選択してください' : 'Choose one'}</option>${SPENDING_RECIPIENTS.map((value) => `<option value="${value}" ${row.recipient === value ? 'selected' : ''}>${escape(destinations[value])}</option>`).join('')}</select></label>${ageField(`spendingAge-${index}`, c.eventAge, row.age, false, language)}${amountField(`spendingAmount-${index}`, `${c.whatPay} (${currency})`, row.amount)}<button type="button" data-remove-spending="${index}" aria-label="${escape(c.remove)}">${escape(c.remove)}</button></fieldset>`;
}
function parseSpending(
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
function spendingInvalidField(row: Draft['spending'][number], index: number) {
  if (!SPENDING_RECIPIENTS.includes(row.recipient as SpendingRecipient))
    return document.querySelector<HTMLSelectElement>(
      `[name="recipient-${index}"]`,
    );
  const age = Number(row.age);
  if (
    !row.age.trim() ||
    !Number.isInteger(age) ||
    age < 0 ||
    age > MAX_PROJECTION_AGE
  )
    return document.querySelector<HTMLButtonElement>(
      `[data-age-field="spendingAge-${index}"]`,
    );
  return document.querySelector<HTMLInputElement>(
    `[name="spendingAmount-${index}"]`,
  );
}
function parseOptionalEvent(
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
function eventInvalidField(
  prefix: 'parent' | 'inheritance',
  age: string,
): HTMLInputElement | HTMLButtonElement | null {
  const ageValue = Number(age);
  const ageInvalid =
    age.trim() === '' ||
    !Number.isInteger(ageValue) ||
    ageValue < 0 ||
    ageValue > MAX_PROJECTION_AGE;
  return ageInvalid
    ? document.querySelector<HTMLButtonElement>(
        `[data-age-field="${prefix}Age"]`,
      )
    : document.querySelector<HTMLInputElement>(`[name="${prefix}Amount"]`);
}
function financeResult(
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
function nullable(value: string): number | null {
  return value.trim() === '' ? null : Number(value);
}
function validTimeDraft(draft: Draft): boolean {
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
function invalidTimeField(draft: Draft): string {
  const work = nullable(draft.workHours);
  const endAge = nullable(draft.workEndAge);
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

import { LIFE_DATA_YEAR, LIFE_EXPECTANCY } from './projection';
import type { Language, PeopleFrequency } from './settings';
import type { SpendingPurpose } from './finance';

export type Copy = {
  title: string;
  settings: string;
  close: string;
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
  birthDate: string;
  birthDateDetails: string;
  birthYear: string;
  birthMonth: string;
  birthDay: string;
  assumedBirthDate: string;
  invalidBirthDate: string;
  otherIncome: string;
  otherIncomeHint: string;
  pension: string;
  pensionAge: string;
  pensionAmount: string;
  pensionHint: string;
  spendingBreakdown: string;
  spendingPurposeNames: Record<SpendingPurpose, string>;
  personForSpending: string;
  daysTogether: string;
  plannedExpense: string;
  annualSpending: string;
  laborIncome: string;
  laborFlowNote: string;
  workEndRequired: string;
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
  debts: string;
  debtAdd: string;
  debtLabel: string;
  debtPrincipal: string;
  debtRate: string;
  debtTerm: string;
  debtHint: string;
  eventLabel: string;
  invalidDebt: string;
};
export const copy: Record<Language, Copy> = {
  ja: {
    title: 'これから',
    settings: '設定',
    close: '閉じる',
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
    ageBand: '給与・運用益を除く年齢ごとの年間収支（現在の円）',
    fromAge: '開始年齢',
    inflow: '入金',
    outflow: '出金',
    addBand: '変更を追加',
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
      daily: '毎日',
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
    birthDate: '生年月日',
    birthDateDetails: '詳細設定・正確な生年月日',
    birthYear: '年',
    birthMonth: '月',
    birthDay: '日',
    assumedBirthDate:
      '初期値は40歳相当の仮の生年月日です。ご自身の生年月日に変更できます。',
    invalidBirthDate: '今日以前の有効な生年月日を入力してください。',
    otherIncome: '年金などの収入（任意）',
    otherIncomeHint: 'ここには家賃収入などを入力し、年金は下の欄に入力します。',
    pension: '公的年金の目安',
    pensionAge: '受給開始年齢',
    pensionAmount: '年間の手取り額',
    pensionHint:
      '選んだ受給開始年齢で見込む年間手取り額を、現在の物価で入力します。',
    spendingBreakdown: '年間支出の内訳',
    spendingPurposeNames: {
      living: '暮らすため',
      self: '自分のため',
      others: '人のため',
    },
    personForSpending: '一緒に過ごす相手（任意）',
    daysTogether: '一緒に過ごす日数（任意）',
    plannedExpense: '予定支出',
    annualSpending: '年間支出',
    laborIncome: '年間の手取り給与',
    laborFlowNote: '給与は退職年齢まで計上します。',
    workEndRequired:
      '手取り給与を試算するには、仕事を終える年齢を設定してください。',
    returnReview:
      '税引後リターンを入力してください。以前の試算はこの前提を確認するまで表示しません。',
    signedHint: '0以上。空欄は0として扱います。',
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
      '修繕や車の買い替えなど、ご自身が負担する予定額を現在価値で入力してください。ここに入力した金額は年間支出から外してください。',
    recipientHint: '友人・大切な人には、上司や部下なども含まれます。',
    invalidSpending:
      '各支出予定に使い道、年齢（0〜120）、正の金額を入力してください。',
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
    debts: '借入金',
    debtAdd: '借入金を追加',
    debtLabel: '借入先・名称（任意）',
    debtPrincipal: '借入残高',
    debtRate: '年利（%）',
    debtTerm: '残りの返済期間（月）',
    debtHint:
      '残り期間と年利から毎月の返済額を概算します。実際の返済額・総費用とは異なる場合があります。年間支出には、ここで入力した返済額を含めないでください。',
    eventLabel: '支出名（任意）',
    invalidDebt:
      '借入金には、正の借入残高、年利0〜100%、残り1〜1440か月を入力してください。名称は40文字以内です。',
  },
  en: {
    title: 'Looking ahead',
    settings: 'Settings',
    close: 'Close',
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
    ageBand: 'Annual net by age, excluding labor and returns (today’s JPY)',
    fromAge: 'Starting age',
    inflow: 'Inflow',
    outflow: 'Outflow',
    addBand: 'Add a change',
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
      daily: 'Daily',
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
    birthDate: 'Date of birth',
    birthDateDetails: 'Advanced · exact date of birth',
    birthYear: 'Year',
    birthMonth: 'Month',
    birthDay: 'Day',
    assumedBirthDate:
      'The default date represents age 40. You can enter your date of birth.',
    invalidBirthDate: 'Enter a valid date of birth on or before today.',
    otherIncome: 'Pension and other income (optional)',
    otherIncomeHint:
      'If this includes the pension amount below, it may be counted twice.',
    pension: 'Estimated public pension',
    pensionAge: 'Age benefits start',
    pensionAmount: 'Annual take-home amount',
    pensionHint:
      'Enter the estimated annual take-home amount for your chosen start age in today’s money.',
    spendingBreakdown: 'Annual spending breakdown',
    spendingPurposeNames: {
      living: 'Living costs',
      self: 'For myself',
      others: 'For other people',
    },
    personForSpending: 'Person to spend time with (optional)',
    daysTogether: 'Days together (optional)',
    plannedExpense: 'Planned expense',
    annualSpending: 'Annual spending',
    laborIncome: 'Annual after-tax labor income',
    laborFlowNote: 'Pay is included until your retirement age.',
    workEndRequired:
      'Set the age you plan to finish work to project labor income.',
    returnReview:
      'Enter an after-tax return. The prior projection stays hidden until this assumption is reviewed.',
    signedHint: 'Zero or more. Blank is treated as zero.',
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
      'Enter what you plan to pay for repairs, a replacement car, or other major expenses in today’s money. Exclude these amounts from annual spending.',
    recipientHint:
      'Friends & people who matter includes a boss, supervisor, or direct report.',
    invalidSpending:
      'For every spending row, choose a purpose and enter an age (0–120) and a positive amount.',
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
    debts: 'Debts',
    debtAdd: 'Add a debt',
    debtLabel: 'Lender or name (optional)',
    debtPrincipal: 'Outstanding principal',
    debtRate: 'Annual interest rate (%)',
    debtTerm: 'Remaining term (months)',
    debtHint:
      'Monthly payments are estimated from the remaining term and rate. Actual payments and total cost may differ. Exclude these payments from annual expenses.',
    eventLabel: 'Expense name (optional)',
    invalidDebt:
      'Enter a positive principal, a rate from 0–100%, and 1–1440 remaining months. Names must be 40 characters or fewer.',
  },
};

import { calculateProjection, LIFE_SOURCE_URL } from './projection';
import {
  MAX_FINANCE_RATE_PCT,
  MAX_FINANCE_YEN,
  MAX_PROJECTION_AGE,
  MIN_FINANCE_RATE_PCT,
  SPENDING_RECIPIENTS,
  SPENDING_PURPOSES,
  type FinanceSettings,
  type SpendingRecipient,
  type SpendingPurpose,
  getPlannedSpending,
} from './finance';
import {
  getPeopleFrequency,
  isPeopleFrequency,
  PEOPLE_FREQUENCIES,
  validateSettings,
  type Language,
  type PeopleFrequency,
  type Settings,
} from './settings';
import { getLifeTableDefaults } from './life-table';
import { LOVED_ONE_RELATIONS } from './loved-ones';
import { ageFromBirthDate, birthDateForAge, isBirthDate } from './calendar';
import { DEFAULT_STARTING_AGE } from './settings';
import { currencyChoices, defaultCurrency, isCurrencyCode } from './currency';
import './phone.css';
import { formatAmountDraft, parseAmountDraft } from './amount';
import { attachAmountMasks } from './amount-mask';
import { openAgePicker } from './age-picker';
import { copy, type Copy } from './phone-copy';
import { financePreviewMarkup } from './phone-finance-preview';
import {
  cardsMarkup,
  lovedProjectionMarkup,
  financeResult,
  escape,
} from './phone-summary';
import {
  type Draft,
  type DraftBand,
  lovedOneDraft,
  parseDraft,
  nullable,
  validTimeDraft,
  invalidTimeField,
} from './phone-draft';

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
    annualLaborIncome:
      options.settings?.finance?.annualLaborIncome == null
        ? ''
        : String(options.settings.finance.annualLaborIncome),
    assets: options.settings?.finance
      ? String(options.settings.finance.assets)
      : '',
    returnPct:
      options.settings?.finance && !options.settings.financeRequiresReturnReview
        ? String(options.settings.finance.annualReturnPct)
        : '',
    inflation: options.settings?.finance
      ? options.settings.finance.inflationPct === 0
        ? ''
        : String(options.settings.finance.inflationPct)
      : '',
    annualSpending: String(
      options.settings?.finance?.bands.find((b) => b.fromAge === 0)
        ?.annualOutflow || '',
    ),
    splitEnabled: Boolean(
      options.settings?.finance?.bands.find((b) => b.fromAge === 0)
        ?.spendingBreakdown,
    ),
    spendingLiving: String(
      options.settings?.finance?.bands.find((b) => b.fromAge === 0)
        ?.spendingBreakdown?.living ?? '',
    ),
    spendingSelf: String(
      options.settings?.finance?.bands.find((b) => b.fromAge === 0)
        ?.spendingBreakdown?.self ?? '',
    ),
    spendingOthers: String(
      options.settings?.finance?.bands.find((b) => b.fromAge === 0)
        ?.spendingBreakdown?.others ?? '',
    ),
    otherIncome: String(
      options.settings?.finance?.bands.find((b) => b.fromAge === 0)
        ?.annualInflow || '',
    ),
    pensionStartAge: options.settings?.finance?.pension
      ? String(options.settings.finance.pension.startAge)
      : '',
    pensionAmount: options.settings?.finance?.pension
      ? String(options.settings.finance.pension.annualAmount)
      : '',
    bands:
      options.settings?.finance &&
      options.settings.finance.bands.some((b) => b.fromAge !== 0)
        ? options.settings.finance.bands
            .filter((b) => b.fromAge !== 0)
            .map((b) => ({
              fromAge: String(b.fromAge),
              annualInflow: String(b.annualInflow || ''),
              annualOutflow: String(b.annualOutflow || ''),
            }))
        : [],
    debts:
      options.settings?.finance?.debts?.map((debt) => ({
        label: debt.label ?? '',
        principal: String(debt.principal),
        annualRatePct: String(debt.annualRatePct),
        remainingMonths: String(debt.remainingMonths),
      })) ?? [],
    currency: isCurrencyCode(options.settings?.currency)
      ? options.settings!.currency!
      : defaultCurrency(navigator.language),
    spending: options.settings?.finance
      ? getPlannedSpending(options.settings.finance).map((item) => ({
          recipient: item.recipient ?? '',
          purpose: item.purpose ?? '',
          label: item.label ?? '',
          person: item.withPerson
            ? `${item.withPerson.initials}|${item.withPerson.relationship}`
            : '',
          daysTogether:
            item.daysTogether == null ? '' : String(item.daysTogether),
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
      lovedOneDraft(person, options.today(), options.settings ?? undefined),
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
  const open = new Set<string>(options.settings?.finance ? [] : ['finance']);
  open.add('people');
  let destroyAmountMasks: (() => void) | null = null;
  const t = () => copy[language];
  function render(restoreScroll = false) {
    destroyAmountMasks?.();
    destroyAmountMasks = null;
    const scrollTop = window.scrollY;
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
    const financePreview = previewMarkup();
    root.innerHTML = `<main class="mm-phone"><header><h1>${c.title}</h1><label class="mm-language"><span class="sr-only">${c.language}</span><select name="language"><option value="ja" ${language === 'ja' ? 'selected' : ''}>日本語</option><option value="en" ${language === 'en' ? 'selected' : ''}>English</option></select></label></header>${cards}${lovedProjectionMarkup(p, c, language, fmt, peopleCount)}${p?.finance ? financeResult(p.finance, p.financeWithInheritance, language, c, currency) : ''}<form novalidate><details data-key="profile" ${open.has('profile') ? 'open' : ''}><summary>${c.profile}<small>${escape(profileSummary)}</small></summary><section class="mm-profile-fields">${ageField('age', c.startingAge, draft.age, false, language)}<p class="mm-note">${escape(c.provisionalAge)}</p></section></details><details data-key="people" ${open.has('people') ? 'open' : ''}><summary>${c.people}</summary><fieldset class="mm-people-fieldset"><button type="button" class="mm-loved-one-add">＋ ${escape(c.addLovedOne)}</button>${draft.lovedOnes.length === 0 && saved.current && getPeopleFrequency(saved.current) !== null ? `<div class="mm-legacy-frequency">${peopleFrequencyField(draft.peopleFrequency, c)}<p class="mm-note">${escape(c.peopleFrequencyHint)}</p>${!('peopleFrequency' in saved.current) && saved.current.peopleHoursPerWeek != null && saved.current.peopleHoursPerWeek > 0 ? `<p class="mm-note">${escape(c.legacyFrequencyHint)}</p>` : ''}</div>` : ''}<div class="mm-loved-ones">${draft.lovedOnes.map((person, i) => lovedOneFields(person, i, c, language, open)).join('')}</div></fieldset></details><details data-key="time" ${open.has('time') ? 'open' : ''}><summary>${c.time}</summary><fieldset><legend>${c.work}</legend>${numberField('workHours', c.hoursWeek, draft.workHours, '0', '168')}${ageField('workEndAge', c.endAge, draft.workEndAge, true, language)}</fieldset></details><section class="mm-money"><h2>${c.money}</h2><p class="mm-note">${saved.current?.financeRequiresReturnReview ? escape(c.returnReview) : language === 'ja' ? '基準年齢時点の資産を現在価値で試算します。' : 'Shows an estimate in today’s money at the benchmark age.'}</p><label>${escape(c.currency)}<select name="currency">${currencyChoices()
      .map(
        (code) =>
          `<option value="${escape(code)}" ${draft.currency === code ? 'selected' : ''}>${escape(code)}</option>`,
      )
      .join(
        '',
      )}</select></label><p class="mm-note">${escape(c.currencyNote)}</p>${amountField('assets', `${c.assets.replace(/\s*\([^)]*\)/, '')} (${draft.currency})`, draft.assets)}${returnPicker(returnChoice, draft.returnPct, c.returnPct, language)}${numberField('inflation', c.inflation, draft.inflation, String(MIN_FINANCE_RATE_PCT), String(MAX_FINANCE_RATE_PCT), '0')}${amountField('annualSpending', `${c.annualSpending} (${draft.currency})`, draft.annualSpending)}<label class="mm-toggle"><input type="checkbox" name="splitEnabled" ${draft.splitEnabled ? 'checked' : ''}><span>${escape(c.spendingBreakdown)}</span></label>${draft.splitEnabled ? `<p class="mm-note">${escape(language === 'ja' ? '内訳の合計が年間支出を置き換えます。無効にすると、保存済みの年間支出に戻ります。' : 'The category total replaces annual spending. Turning this off restores the saved annual total.')}</p>${amountField('spendingLiving', c.spendingPurposeNames.living, draft.spendingLiving)}${amountField('spendingSelf', c.spendingPurposeNames.self, draft.spendingSelf)}${amountField('spendingOthers', c.spendingPurposeNames.others, draft.spendingOthers)}` : ''}${amountField('annualLaborIncome', `${c.laborIncome} (${draft.currency})`, draft.annualLaborIncome)}<p class="mm-note mm-labor-note">${escape(c.laborFlowNote)}</p><details class="mm-advanced" data-key="finance-income" ${open.has('finance-income') ? 'open' : ''}><summary>${language === 'ja' ? '年金などの収入' : 'Pension and other income'}</summary>${amountField('otherIncome', `${c.otherIncome} (${draft.currency})`, draft.otherIncome)}<p class="mm-note">${escape(c.otherIncomeHint)}</p><fieldset class="mm-pension"><legend>${escape(c.pension)}</legend>${ageField('pensionStartAge', c.pensionAge, draft.pensionStartAge, true, language)}${amountField('pensionAmount', `${c.pensionAmount} (${draft.currency})`, draft.pensionAmount)}<p class="mm-note">${escape(c.pensionHint)} <a href="https://www.nenkin.go.jp/denshibenri_kojin/n_net/introduction/estimatedamount.html" target="_blank" rel="noreferrer">${language === 'ja' ? 'ねんきんネットの試算' : 'Japan Pension Service estimates'}</a></p></fieldset></details><details class="mm-advanced" data-key="finance-advanced" ${draft.bands.length || open.has('finance-advanced') ? 'open' : ''}><summary>${language === 'ja' ? '将来の支出・収入を設定' : 'Set future spending and income'}</summary><p class="mm-note">${language === 'ja' ? '選択した年齢から、年間支出と収入の両方が切り替わります。' : 'From the selected age, both annual spending and income change.'}</p><div class="mm-bands">${draft.bands.map((b, i) => bandFields(b, i, c, draft.currency, language)).join('')}</div>${draft.bands.length === 0 ? `<button type="button" class="mm-add">＋ ${escape(c.addBand)}</button>` : ''}</details><details class="mm-debts" data-key="debts" ${draft.debts.length || open.has('debts') ? 'open' : ''}><summary>${escape(c.debts)}</summary><p class="mm-note">${escape(c.debtHint)}</p><div class="mm-debt-rows">${draft.debts.map((row, i) => debtFields(row, i, c, draft.currency)).join('')}</div><button type="button" class="mm-debt-add">＋ ${escape(c.debtAdd)}</button></details><details class="mm-parent-events" data-key="parent-events" ${open.has('parent-events') ? 'open' : ''}><summary>${escape(language === 'ja' ? '大きな支出・相続' : 'Large expenses & inheritance')}</summary><p class="mm-note">${escape(c.selfFundedHint)} ${escape(c.eventAgeHint)}</p><div class="mm-spending-rows">${draft.spending.map((row, i) => spendingFields(row, i, c, draft.currency, language, draft.lovedOnes)).join('')}</div><button type="button" class="mm-spending-add">＋ ${escape(c.addSpending)}</button><p class="mm-note">${escape(c.recipientHint)}</p>${eventFields('inheritance', c.inheritance, draft.inheritanceAge, draft.inheritanceAmount, c, draft.currency, language)}<p class="mm-note">${escape(c.inheritanceHint)}</p></details><div data-finance-preview>${financePreview}</div></section><button class="mm-save" type="submit" ${busy ? 'disabled' : ''}>${c.save}</button><p role="status" aria-live="polite" class="mm-message">${escape(message)}</p></form><details class="mm-method"><summary>${c.details}</summary><p>${escape(c.provisionalAge)} ${escape(c.expectancy)} <a href="${LIFE_SOURCE_URL}" target="_blank" rel="noreferrer">${c.source}</a></p><p>${language === 'ja' ? '時間は入力値からの概算です。資産は税引後リターンを入力し、現在価値で試算します。' : 'Time values are estimates from your inputs. Asset estimates use your after-tax return and today’s money.'}</p></details></main>`;
    if (restoreScroll) window.scrollTo(0, scrollTop);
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
    destroyAmountMasks = attachAmountMasks(
      form.querySelectorAll<HTMLInputElement>('[data-amount]'),
      () => collect(form),
    );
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
    form.addEventListener('input', () => {
      collect(form);
      if (document.activeElement?.matches('[data-amount]')) return;
      const preview = root.querySelector<HTMLElement>('[data-finance-preview]');
      if (preview) preview.innerHTML = previewMarkup();
    });
    form.addEventListener('focusout', (event) => {
      const input = event.target as HTMLInputElement;
      if (
        input.name === 'inflation' &&
        input.value !== '' &&
        Number.isFinite(input.valueAsNumber)
      ) {
        input.value = String(input.valueAsNumber);
        collect(form);
      }
      if (input.matches('[data-amount]')) {
        collect(form);
        const preview = root.querySelector<HTMLElement>(
          '[data-finance-preview]',
        );
        if (preview) preview.innerHTML = previewMarkup();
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
      if (!document.activeElement?.matches('[data-amount]')) {
        const preview = root.querySelector<HTMLElement>(
          '[data-finance-preview]',
        );
        if (preview) preview.innerHTML = previewMarkup();
      }
      if (
        event.target instanceof HTMLInputElement &&
        event.target.name === 'splitEnabled'
      ) {
        render(true);
        return;
      }
      if (
        event.target instanceof HTMLSelectElement &&
        event.target.name.startsWith('person-')
      ) {
        render();
        return;
      }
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
        frequency: '',
      });
      open.add('people');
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
      draft.spending.push({
        recipient: '',
        purpose: '',
        label: '',
        person: '',
        daysTogether: '',
        age: '',
        amount: '',
      });
      open.add('finance');
      open.add('parent-events');
      render();
    });
    root.querySelector('.mm-debt-add')?.addEventListener('click', () => {
      collect(form);
      draft.debts.push({
        label: '',
        principal: '',
        annualRatePct: '',
        remainingMonths: '',
      });
      open.add('debts');
      render();
      root
        .querySelector<HTMLInputElement>(
          `[name="debtLabel-${draft.debts.length - 1}"]`,
        )
        ?.focus();
    });
    root.querySelector('.mm-add')?.addEventListener('click', () => {
      collect(form);
      const draftAge = nullable(draft.age);
      const currentAge = Math.floor(
        draftAge !== null && Number.isFinite(draftAge)
          ? draftAge
          : (summary()?.currentAge ?? 0),
      );
      const currentBandAge =
        draft.workEndAge.trim() && Number(draft.workEndAge) > currentAge
          ? String(draft.workEndAge)
          : '';
      draft.bands.push({
        fromAge: currentBandAge,
        annualInflow: currentBandAge ? draft.otherIncome : '',
        annualOutflow: currentBandAge ? draft.annualSpending : '',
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
      const debtIndex = target.dataset.removeDebt;
      if (debtIndex !== undefined) {
        collect(form);
        draft.debts.splice(Number(debtIndex), 1);
        render();
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (busy) return;
      void submit(form);
    });
  }
  function collect(form: HTMLFormElement) {
    const d = new FormData(form);
    draft.age = String(d.get('age') ?? '');
    const sharedFrequency = d.get('peopleFrequency');
    if (sharedFrequency !== null)
      draft.peopleFrequency = String(sharedFrequency);
    draft.workHours = String(d.get('workHours') ?? '');
    draft.workEndAge = String(d.get('workEndAge') ?? '');
    draft.annualLaborIncome = String(d.get('annualLaborIncome') ?? '');
    draft.assets = String(d.get('assets') ?? '');
    draft.returnPct = String(d.get('returnPct') ?? '');
    draft.inflation = String(d.get('inflation') ?? '');
    draft.annualSpending = String(d.get('annualSpending') ?? '');
    draft.otherIncome = String(d.get('otherIncome') ?? '');
    draft.pensionStartAge = String(d.get('pensionStartAge') ?? '');
    draft.pensionAmount = String(d.get('pensionAmount') ?? '');
    draft.splitEnabled = d.has('splitEnabled');
    draft.spendingLiving = String(d.get('spendingLiving') ?? '');
    draft.spendingSelf = String(d.get('spendingSelf') ?? '');
    draft.spendingOthers = String(d.get('spendingOthers') ?? '');
    draft.currency = String(d.get('currency') ?? draft.currency);
    draft.spending = draft.spending.map((_, i) => ({
      recipient: (d.has(`recipient-${i}`)
        ? String(d.get(`recipient-${i}`) ?? '')
        : draft.spending[i].recipient) as SpendingRecipient | '',
      purpose: String(d.get(`purpose-${i}`) ?? draft.spending[i].purpose) as
        SpendingPurpose | '',
      person: String(d.get(`person-${i}`) ?? ''),
      daysTogether: String(d.get(`daysTogether-${i}`) ?? ''),
      age: String(d.get(`spendingAge-${i}`) ?? ''),
      amount: String(d.get(`spendingAmount-${i}`) ?? ''),
      label: String(d.get(`spendingLabel-${i}`) ?? ''),
    }));
    draft.debts = draft.debts.map((_, i) => ({
      label: String(d.get(`debtLabel-${i}`) ?? ''),
      principal: String(d.get(`debtPrincipal-${i}`) ?? ''),
      annualRatePct: String(d.get(`debtRate-${i}`) ?? ''),
      remainingMonths: String(d.get(`debtTerm-${i}`) ?? ''),
    }));
    draft.inheritanceAge = String(d.get('inheritanceAge') ?? '');
    draft.inheritanceAmount = String(d.get('inheritanceAmount') ?? '');
    draft.lovedOnes = draft.lovedOnes.map((person, i) => ({
      ...person,
      initials: String(d.get(`personInitials-${i}`) ?? ''),
      frequency: isPeopleFrequency(d.get(`personFrequency-${i}`))
        ? (d.get(`personFrequency-${i}`) as PeopleFrequency)
        : '',
      relationship: String(d.get(`personRelation-${i}`) ?? ''),
      age: String(d.get(`personAge-${i}`) ?? ''),
      meanAge: String(d.get(`personMean-${i}`) ?? ''),
      standardDeviation: String(d.get(`personDeviation-${i}`) ?? ''),
    }));
    draft.bands = draft.bands.map((_, i) => ({
      fromAge: String(d.get(`fromAge-${i}`) ?? ''),
      annualInflow: String(d.get(`income-${i}`) ?? ''),
      annualOutflow: String(d.get(`spending-${i}`) ?? ''),
    }));
  }
  async function submit(form: HTMLFormElement) {
    collect(form);
    const parsed = parseDraft(draft, returnChoice, options.today());
    const {
      invalidLovedOne,
      invalidPersonField,
      invalidSpendingRow,
      invalidDebtRow,
      invalidDebtField,
      lovedOnes,
      inheritance,
      finance,
      financeComplete,
      financeIssue,
    } = parsed;
    const birthDate = resolvedBirthDate();
    const next =
      financeComplete && birthDate && isCurrencyCode(draft.currency)
        ? validateSettings(
            {
              birthDate,
              language,
              peopleHoursPerWeek: saved.current?.peopleHoursPerWeek ?? null,
              peopleFrequency: isPeopleFrequency(draft.peopleFrequency)
                ? draft.peopleFrequency
                : null,
              workHoursPerWeek: nullable(draft.workHours),
              workEndAge: nullable(draft.workEndAge),
              finance,
              lovedOnes,
              currency: draft.currency,
            },
            options.today(),
          )
        : null;
    const wageNeedsEndAge =
      (finance.annualLaborIncome ?? 0) > 0 && !draft.workEndAge.trim();
    if (!next || invalidPersonField || wageNeedsEndAge) {
      const invalidParent = invalidSpendingRow >= 0;
      const invalidInheritance = inheritance === null;
      message = wageNeedsEndAge
        ? t().workEndRequired
        : invalidPersonField
          ? t().personValidation
          : invalidDebtRow >= 0
            ? t().invalidDebt
            : invalidParent
              ? t().invalidSpending
              : invalidInheritance
                ? t().invalidInheritanceEvent
                : financeIssue
                  ? financeIssueMessage(financeIssue, language)
                  : t().invalid;
      const section = wageNeedsEndAge
        ? 'time'
        : invalidPersonField
          ? 'people'
          : !birthDate || !isBirthDate(birthDate, options.today())
            ? 'profile'
            : !validTimeDraft(draft)
              ? 'time'
              : 'finance';
      open.add(section);
      if (financeIssue === 'bands') open.add('finance-advanced');
      if (financeIssue === 'otherIncome') open.add('finance-income');
      if (financeIssue === 'debts' || invalidDebtRow >= 0) open.add('debts');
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
        : wageNeedsEndAge
          ? root.querySelector<HTMLButtonElement>(
              '[data-age-field="workEndAge"]',
            )
          : invalidDebtRow >= 0
            ? root.querySelector<HTMLElement>(
                `[name="${invalidDebtField}-${invalidDebtRow}"]`,
              )
            : invalidParent
              ? spendingInvalidField(
                  draft.spending[invalidSpendingRow],
                  invalidSpendingRow,
                )
              : invalidInheritance
                ? eventInvalidField('inheritance', draft.inheritanceAge)
                : section === 'finance' && financeIssue === 'assets'
                  ? root.querySelector<HTMLInputElement>('[name="assets"]')
                  : section === 'finance' && financeIssue === 'returnPct'
                    ? returnChoice === 'custom'
                      ? root.querySelector<HTMLInputElement>(
                          '[name="returnPct"]',
                        )
                      : root.querySelector<HTMLButtonElement>('[data-return]')
                    : section === 'finance' && financeIssue === 'inflation'
                      ? root.querySelector<HTMLInputElement>(
                          '[name="inflation"]',
                        )
                      : section === 'finance' &&
                          financeIssue === 'annualSpending'
                        ? root.querySelector<HTMLInputElement>(
                            '[name="annualSpending"]',
                          )
                        : section === 'finance' &&
                            financeIssue === 'otherIncome'
                          ? root.querySelector<HTMLInputElement>(
                              '[name="otherIncome"]',
                            )
                          : section === 'finance' && financeIssue === 'pension'
                            ? root.querySelector<HTMLElement>(
                                draft.pensionStartAge.trim()
                                  ? '[name="pensionAmount"]'
                                  : '[data-age-field="pensionStartAge"]',
                              )
                            : section === 'finance' &&
                                financeIssue === 'spendingBreakdown'
                              ? root.querySelector<HTMLInputElement>(
                                  !draft.spendingLiving.trim()
                                    ? '[name="spendingLiving"]'
                                    : !draft.spendingSelf.trim()
                                      ? '[name="spendingSelf"]'
                                      : !draft.spendingOthers.trim()
                                        ? '[name="spendingOthers"]'
                                        : '[name="annualSpending"]',
                                )
                              : section === 'finance' &&
                                  financeIssue === 'laborIncome'
                                ? root.querySelector<HTMLInputElement>(
                                    '[name="annualLaborIncome"]',
                                  )
                                : section === 'finance' &&
                                    financeIssue === 'bands'
                                  ? invalidBandField(draft.bands)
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
                                              !Number.isInteger(
                                                Number(band.fromAge),
                                              ) ||
                                              Number(band.fromAge) < 0 ||
                                              Number(band.fromAge) >
                                                MAX_PROJECTION_AGE,
                                          )
                                        ? root.querySelector<HTMLButtonElement>(
                                            `[data-age-field="fromAge-${draft.bands.findIndex((band) => band.fromAge.trim() === '' || !Number.isInteger(Number(band.fromAge)) || Number(band.fromAge) < 0 || Number(band.fromAge) > MAX_PROJECTION_AGE)}"]`,
                                          )
                                        : root.querySelector<HTMLInputElement>(
                                            '[name="assets"]',
                                          );
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'center' });
      return;
    }
    busy = true;
    message = language === 'ja' ? '保存中…' : 'Saving…';
    render(true);
    root
      .querySelector<HTMLElement>('.mm-message')
      ?.scrollIntoView({ block: 'nearest' });
    try {
      await options.save(next);
      saved.current = next;
      draft.lovedOnes = (next.lovedOnes ?? []).map((person) =>
        lovedOneDraft(person, options.today(), next),
      );
      message = t().saved;
    } catch {
      message = t().failed;
    } finally {
      busy = false;
      render(true);
      root
        .querySelector<HTMLElement>('.mm-message')
        ?.scrollIntoView({ block: 'nearest' });
    }
  }
  function summary() {
    return saved.current &&
      isBirthDate(saved.current.birthDate, options.today())
      ? calculateProjection(saved.current, options.today())
      : null;
  }
  function previewMarkup() {
    const parsed = parseDraft(draft, returnChoice, options.today());
    const date = resolvedBirthDate();
    const finance = parsed.financeComplete ? parsed.finance : null;
    let projection: ReturnType<typeof calculateProjection> | null = null;
    let previewFinance: FinanceSettings | null = null;
    try {
      const candidate =
        date && finance
          ? validateSettings(
              {
                birthDate: date,
                language,
                peopleHoursPerWeek: null,
                workHoursPerWeek: null,
                workEndAge: nullable(draft.workEndAge),
                finance,
                lovedOnes: [],
                currency: draft.currency,
              },
              options.today(),
            )
          : null;
      projection = candidate
        ? calculateProjection(candidate, options.today())
        : null;
      previewFinance = candidate?.finance ?? null;
    } catch {
      projection = null;
      previewFinance = null;
    }
    const markup = financePreviewMarkup(
      projection,
      previewFinance,
      language,
      draft.currency,
      nullable(draft.workEndAge),
    );
    return (parsed.finance.annualLaborIncome ?? 0) > 0 &&
      !draft.workEndAge.trim()
      ? `<p class="mm-note mm-labor-note">${escape(t().workEndRequired)}</p>${markup}`
      : markup;
  }
  function resolvedBirthDate(): string | null {
    if (draft.age.trim() === '') return null;
    const age = Number(draft.age);
    if (!Number.isInteger(age) || age < 0 || age > MAX_PROJECTION_AGE)
      return null;
    return saved.current &&
      (age === initialAge ||
        ageFromBirthDate(saved.current.birthDate, options.today()) === age)
      ? saved.current.birthDate
      : birthDateForAge(age, options.today());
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

function financeIssueMessage(
  issue:
    | 'assets'
    | 'returnPct'
    | 'inflation'
    | 'annualSpending'
    | 'otherIncome'
    | 'pension'
    | 'spendingBreakdown'
    | 'laborIncome'
    | 'bands'
    | 'debts',
  language: Language,
): string {
  const en: Record<typeof issue, string> = {
    assets:
      'Enter current assets as a whole amount within the supported range.',
    returnPct: 'Choose or enter a valid after-tax return.',
    inflation:
      'Enter a valid inflation rate and check that real growth is supported.',
    annualSpending:
      'Enter annual spending as a nonnegative whole amount within the supported range.',
    otherIncome:
      'Enter other income as a nonnegative whole amount within the supported range.',
    pension: 'Check the pension start age and annual amount.',
    spendingBreakdown:
      'Enter all three categories and make their sum equal annual spending.',
    laborIncome:
      'Enter annual after-tax labor income as a nonnegative whole amount within the supported range.',
    bands:
      'Check the change age, annual spending, and other income. Ages must be unique and later than 0.',
    debts:
      'Check the debt balance, annual rate, remaining months, and optional name.',
  };
  const ja: Record<typeof issue, string> = {
    assets: '現在の資産を、範囲内の整数で入力してください。',
    returnPct: '有効な税引後リターンを選択または入力してください。',
    inflation:
      'インフレ率を確認してください。実質成長率の前提も確認してください。',
    annualSpending: '年間支出を、範囲内の0以上の整数で入力してください。',
    otherIncome: 'その他の収入を、範囲内の0以上の整数で入力してください。',
    pension: '年金の開始年齢と年額を確認してください。',
    spendingBreakdown:
      '3つの内訳を入力し、合計を年間支出と一致させてください。',
    laborIncome: '年間の手取り給与を、範囲内の0以上の整数で入力してください。',
    bands:
      '変更年齢、年間支出、収入を確認してください。年齢は重複せず、1歳以上にしてください。',
    debts: '借入残高、年利、残りの返済期間、任意の名称を確認してください。',
  };
  return (language === 'ja' ? ja : en)[issue];
}

function invalidBandField(bands: DraftBand[]): HTMLElement | null {
  const seen = new Set<number>();
  const index = bands.findIndex((band) => {
    const age = Number(band.fromAge);
    if (
      !band.fromAge.trim() ||
      !Number.isInteger(age) ||
      age <= 0 ||
      age > MAX_PROJECTION_AGE ||
      seen.has(age)
    )
      return true;
    seen.add(age);
    const inflow = parseAmountDraft(band.annualInflow);
    const outflow = parseAmountDraft(band.annualOutflow);
    const income = inflow === null ? NaN : Number(inflow);
    const spending = outflow === null ? NaN : Number(outflow);
    return (
      inflow === null ||
      outflow === null ||
      !Number.isSafeInteger(income) ||
      income < 0 ||
      income > MAX_FINANCE_YEN ||
      !Number.isSafeInteger(spending) ||
      spending < 0 ||
      spending > MAX_FINANCE_YEN
    );
  });
  if (index < 0) return null;
  const band = bands[index];
  const age = Number(band.fromAge);
  const duplicate = bands
    .slice(0, index)
    .some((prior) => Number(prior.fromAge) === age);
  const invalidAge =
    duplicate ||
    !band.fromAge.trim() ||
    !Number.isInteger(age) ||
    age <= 0 ||
    age > MAX_PROJECTION_AGE;
  return document.querySelector<HTMLElement>(
    invalidAge
      ? `[data-age-field="fromAge-${index}"]`
      : !Number.isSafeInteger(Number(parseAmountDraft(band.annualOutflow))) ||
          Number(band.annualOutflow.replaceAll(',', '')) < 0 ||
          Number(band.annualOutflow.replaceAll(',', '')) > MAX_FINANCE_YEN
        ? `[name="spending-${index}"]`
        : `[name="income-${index}"]`,
  );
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
  return `<article class="mm-loved-row"><div class="mm-loved-row__head"><strong>${escape(person.initials || c.people)}</strong><button type="button" class="mm-remove-loved" data-remove-loved="${i}">${escape(c.remove)}</button></div><label>${escape(c.initials)}<input name="personInitials-${i}" type="text" maxlength="12" autocomplete="off" value="${escape(person.initials)}" placeholder="K.T." aria-describedby="loved-hint-${i}"></label><small class="mm-note" id="loved-hint-${i}">${language === 'ja' ? '英字1〜3文字のイニシャルを使います。' : 'Use 1–3 letters for initials.'}</small>${ageField(`personAge-${i}`, c.personAge, person.age, false, language)}<label>${escape(c.peopleFrequencyLabel)}<select name="personFrequency-${i}">${peopleFrequencyOptions(person.frequency, c)}</select></label><label>${escape(c.relationship)}<select name="personRelation-${i}"><option value="">${escape(c.peopleUnset)}</option>${relation}</select></label><details class="mm-person-advanced" data-key="person-advanced-${i}" ${open.has(`person-advanced-${i}`) ? 'open' : ''}><summary>${escape(c.personAdvanced)}</summary><label>${escape(c.lifespanMean)}<input name="personMean-${i}" type="number" inputmode="decimal" min="${person.age || 0}" max="150" step="any" value="${escape(person.meanAge)}" placeholder="${defaultMean}"></label><label>${escape(c.deviation)}<input name="personDeviation-${i}" type="number" inputmode="decimal" min="0" max="50" step="any" value="${escape(person.standardDeviation)}" placeholder="${defaults?.standardDeviation ?? ''}"></label><p class="mm-note">${language === 'ja' ? '空欄には年齢別の初期値が適用されます。' : 'Blank fields use defaults for the current age.'}</p></details></article>`;
}
function peopleFrequencyField(value: string, c: Copy) {
  return `<label>${escape(c.peopleFrequencyLabel)}<select name="peopleFrequency">${peopleFrequencyOptions(value, c)}</select></label>`;
}
function peopleFrequencyOptions(value: string, c: Copy) {
  return ['', ...PEOPLE_FREQUENCIES]
    .map(
      (frequency) =>
        `<option value="${frequency}" ${frequency === value ? 'selected' : ''}>${escape(c.frequencyNames[frequency as PeopleFrequency | ''])}</option>`,
    )
    .join('');
}
function numberField(
  name: string,
  label: string,
  value: string,
  min: string,
  max?: string,
  placeholder = '',
) {
  return `<label>${escape(label)}<input name="${name}" type="number" inputmode="decimal" min="${min}" ${max ? `max="${max}"` : ''} step="any" value="${escape(value)}" placeholder="${placeholder}"></label>`;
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
function debtFields(
  row: Draft['debts'][number],
  index: number,
  c: Copy,
  currency: string,
) {
  return `<fieldset class="mm-debt-row"><legend>${escape(c.debts)} ${index + 1}</legend><label>${escape(c.debtLabel)}<input name="debtLabel-${index}" type="text" maxlength="40" autocomplete="off" value="${escape(row.label)}"></label>${amountField(`debtPrincipal-${index}`, `${c.debtPrincipal} (${escape(currency)})`, row.principal)}<label>${escape(c.debtRate)}<input name="debtRate-${index}" type="number" inputmode="decimal" min="0" max="100" step="any" value="${escape(row.annualRatePct)}"></label><label>${escape(c.debtTerm)}<input name="debtTerm-${index}" type="number" inputmode="numeric" min="1" max="1440" step="1" value="${escape(row.remainingMonths)}"></label><button type="button" data-remove-debt="${index}" aria-label="${escape(c.remove)}">${escape(c.remove)}</button></fieldset>`;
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
  return `<fieldset class="mm-band"><legend>${escape(c.fromAge)} ${i + 1}</legend>${ageField(`fromAge-${i}`, c.fromAge, b.fromAge, false, language)}${amountField(`spending-${i}`, `${c.annualSpending} (${escape(currency)})`, b.annualOutflow)}${amountField(`income-${i}`, `${c.otherIncome} (${escape(currency)})`, b.annualInflow)}<button type="button" data-remove="${i}" aria-label="${c.remove}">${c.remove}</button></fieldset>`;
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
  lovedOnes: Draft['lovedOnes'],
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
  const purposeOptions = SPENDING_PURPOSES.map(
    (value) =>
      `<option value="${value}" ${row.purpose === value ? 'selected' : ''}>${escape(c.spendingPurposeNames[value])}</option>`,
  ).join('');
  const people = new Map<string, string>();
  for (const person of lovedOnes)
    if (person.initials && person.relationship)
      people.set(
        `${person.initials}|${person.relationship}`,
        `${person.initials} · ${c.relationNames[person.relationship] ?? person.relationship}`,
      );
  if (row.person) {
    const [initials, relationship] = row.person.split('|');
    if (initials && relationship)
      people.set(
        row.person,
        `${initials} · ${c.relationNames[relationship] ?? relationship}`,
      );
  }
  return `<fieldset class="mm-event mm-spending-row"><legend>${escape(c.plannedExpense)}</legend><label>${escape(c.eventLabel)}<input name="spendingLabel-${index}" type="text" maxlength="40" autocomplete="off" value="${escape(row.label)}"></label><label>${escape(language === 'ja' ? '使い道' : 'Purpose')}<select name="purpose-${index}"><option value="" ${row.purpose === '' ? 'selected' : ''}>${escape(language === 'ja' ? '選択してください' : 'Choose one')}</option>${purposeOptions}</select></label>${row.purpose || !row.recipient ? '' : `<label>${escape(c.recipient)}<select name="recipient-${index}"><option value="">${language === 'ja' ? '選択してください' : 'Choose one'}</option>${SPENDING_RECIPIENTS.map((value) => `<option value="${value}" ${row.recipient === value ? 'selected' : ''}>${escape(destinations[value])}</option>`).join('')}</select></label>`}${ageField(`spendingAge-${index}`, c.eventAge, row.age, false, language)}${amountField(`spendingAmount-${index}`, `${c.whatPay} (${currency})`, row.amount)}<label>${escape(c.personForSpending)}<select name="person-${index}"><option value="">${language === 'ja' ? 'なし' : 'None'}</option>${[...people].map(([key, label]) => `<option value="${escape(key)}" ${row.person === key ? 'selected' : ''}>${escape(label)}</option>`).join('')}</select></label>${row.person ? `<label>${escape(c.daysTogether)}<input name="daysTogether-${index}" type="number" min="1" max="366" step="1" value="${escape(row.daysTogether)}"></label>` : ''}<button type="button" data-remove-spending="${index}" aria-label="${escape(c.remove)}">${escape(c.remove)}</button></fieldset>`;
}
function spendingInvalidField(row: Draft['spending'][number], index: number) {
  if (
    !row.purpose &&
    !SPENDING_RECIPIENTS.includes(row.recipient as SpendingRecipient)
  )
    return document.querySelector<HTMLSelectElement>(
      `[name="purpose-${index}"]`,
    );
  if (
    row.person &&
    row.daysTogether.trim() &&
    (!Number.isInteger(Number(row.daysTogether)) ||
      Number(row.daysTogether) < 1 ||
      Number(row.daysTogether) > 366)
  )
    return document.querySelector<HTMLInputElement>(
      `[name="daysTogether-${index}"]`,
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

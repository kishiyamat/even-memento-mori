import { calculateProjection, LIFE_SOURCE_URL } from './projection';
import {
  MAX_FINANCE_YEN,
  MAX_PROJECTION_AGE,
  SPENDING_RECIPIENTS,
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
import {
  ageFromBirthDate,
  birthDateForAge,
  isBirthDate,
  parseDate,
} from './calendar';
import { DEFAULT_STARTING_AGE } from './settings';
import { defaultCurrency, isCurrencyCode } from './currency';
import './phone.css';
import { parseAmountDraft } from './amount';
import { attachAmountMasks } from './amount-mask';
import { bindAgeWheels, setAgeWheelValue } from './age-wheel';
import './age-wheel.css';
import { copy, type Copy } from './phone-copy';
import { financePreviewMarkup } from './phone-finance-preview';
import {
  ageField,
  birthDateFieldName,
  birthDateFieldsMarkup,
  financeFormMarkup,
  numberField,
  updateReturnPreset,
  type BirthDateFields,
} from './phone-form';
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

function normalizeBirthDigits(value: string): string {
  return value.replace(/[０-９]/gu, (digit) =>
    String.fromCharCode(digit.charCodeAt(0) - 0xfee0),
  );
}

function parseBirthDateFields(
  fields: BirthDateFields,
  today: string,
): { date: string | null; invalidField: keyof BirthDateFields | null } {
  const year = normalizeBirthDigits(fields.year).trim();
  const month = normalizeBirthDigits(fields.month).trim();
  const day = normalizeBirthDigits(fields.day).trim();
  if (!/^\d{4}$/u.test(year) || Number(year) < 1)
    return { date: null, invalidField: 'year' };
  if (!/^\d{1,2}$/u.test(month) || Number(month) < 1 || Number(month) > 12)
    return { date: null, invalidField: 'month' };
  if (!/^\d{1,2}$/u.test(day)) return { date: null, invalidField: 'day' };
  const candidate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  if (!parseDate(candidate)) return { date: null, invalidField: 'day' };
  if (!isBirthDate(candidate, today))
    return { date: null, invalidField: 'year' };
  return { date: candidate, invalidField: null };
}

function updateLovedOneAgeDependents(
  form: HTMLFormElement,
  field: string,
  value: string,
): void {
  const match = /^personAge-(\d+)$/.exec(field);
  if (!match || !value) return;
  const article = form.querySelector<HTMLElement>(
    `.mm-loved-row:nth-child(${Number(match[1]) + 1})`,
  );
  if (!article) return;
  const age = Math.min(Number(value), MAX_PROJECTION_AGE);
  const defaults = getLifeTableDefaults(age);
  const mean = article.querySelector<HTMLInputElement>(
    `[name="personMean-${match[1]}"]`,
  );
  const deviation = article.querySelector<HTMLInputElement>(
    `[name="personDeviation-${match[1]}"]`,
  );
  if (mean) {
    mean.min = String(age);
    mean.placeholder = (
      defaults.meanAge + Math.max(0, Number(value) - MAX_PROJECTION_AGE)
    ).toFixed(2);
  }
  if (deviation) deviation.placeholder = String(defaults.standardDeviation);
}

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
  let birthDateDraft =
    options.settings?.birthDate ??
    birthDateForAge(DEFAULT_STARTING_AGE, options.today()) ??
    '';
  const initialBirthDate = parseDate(birthDateDraft);
  const birthDateFields: BirthDateFields = {
    year: initialBirthDate
      ? String(initialBirthDate.year).padStart(4, '0')
      : '',
    month: initialBirthDate ? String(initialBirthDate.month) : '',
    day: initialBirthDate ? String(initialBirthDate.day) : '',
  };
  let showBirthDateAssumption = !options.settings;
  const saved = { current: options.settings };
  const draft: Draft = {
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
  let birthDateInvalid = false;
  let birthDateInvalidField: keyof BirthDateFields | null = null;
  let financeOpen = false;
  let financeTab: 'basic' | 'estimate' | 'details' = 'basic';
  let pointerActivation = false;
  let previewUpdatePending = false;
  let returnChoice: '0' | '2' | '4' | 'custom' | null =
    options.settings?.finance && !options.settings.financeRequiresReturnReview
      ? ['0', '2', '4'].includes(
          String(options.settings.finance.annualReturnPct),
        )
        ? (String(options.settings.finance.annualReturnPct) as '0' | '2' | '4')
        : 'custom'
      : null;
  const open = new Set<string>();
  open.add('people');
  let destroyAmountMasks: (() => void) | null = null;
  let destroyAgeWheels: (() => void) | null = null;
  const t = () => copy[language];
  function financeDialog(): HTMLDialogElement | null {
    return root.querySelector<HTMLDialogElement>('dialog#money');
  }

  function applyFinanceTab(dialog: HTMLDialogElement) {
    dialog
      .querySelectorAll<HTMLElement>('[data-finance-panel]')
      .forEach((panel) => {
        panel.hidden = panel.dataset.financePanel !== financeTab;
      });
    dialog
      .querySelectorAll<HTMLButtonElement>('[data-finance-tab]')
      .forEach((tab) => {
        const selected = tab.dataset.financeTab === financeTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
  }

  function closeFinance(dialog: HTMLDialogElement) {
    financeOpen = false;
    dialog.close();
    root
      .querySelector<HTMLElement>('[data-finance-open]')
      ?.focus({ preventScroll: true });
  }

  root.addEventListener('click', (event) => {
    if (!(event.target as HTMLElement).closest('[data-finance-open]')) return;
    const dialog = financeDialog();
    if (!dialog || dialog.open) return;
    financeOpen = true;
    financeTab = 'basic';
    applyFinanceTab(dialog);
    dialog.showModal();
  });

  function render(restoreScroll = false) {
    destroyAmountMasks?.();
    destroyAmountMasks = null;
    destroyAgeWheels?.();
    destroyAgeWheels = null;
    const scrollTop = window.scrollY;
    const financeScroll =
      financeDialog()?.querySelector<HTMLElement>('[data-finance-scroll]')
        ?.scrollTop ?? 0;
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
    const profileAge = ageFromBirthDate(birthDateDraft, options.today());
    const referenceAge = profileAge ?? DEFAULT_STARTING_AGE;
    const financePreview = previewMarkup();
    root.innerHTML = `<main class="mm-phone"><header><h1>${c.title}</h1><label class="mm-language"><span class="sr-only">${c.language}</span><select name="language"><option value="ja" ${language === 'ja' ? 'selected' : ''}>日本語</option><option value="en" ${language === 'en' ? 'selected' : ''}>English</option></select></label></header>${cards}${lovedProjectionMarkup(p, c, language, fmt, peopleCount)}${p?.finance ? financeResult(p.finance, p.financeWithInheritance, language, c, currency) : ''}<form novalidate><section class="mm-profile-fields" aria-labelledby="profile-heading"><h2 id="profile-heading">${escape(c.profile)}</h2>${ageField('profileAge', c.personAge, String(referenceAge), false, language)}<details data-key="birth-precision" ${open.has('birth-precision') ? 'open' : ''}><summary>${escape(c.birthDateDetails)}</summary>${birthDateFieldsMarkup(birthDateFields, c, birthDateInvalidField, birthDateInvalid ? c.invalidBirthDate : '', showBirthDateAssumption ? c.assumedBirthDate : '')}</details></section><details data-key="people" ${open.has('people') ? 'open' : ''}><summary>${c.people}</summary><fieldset class="mm-people-fieldset"><button type="button" class="mm-loved-one-add">＋ ${escape(c.addLovedOne)}</button>${draft.lovedOnes.length === 0 && saved.current && getPeopleFrequency(saved.current) !== null ? `<div class="mm-legacy-frequency">${peopleFrequencyField(draft.peopleFrequency, c)}<p class="mm-note">${escape(c.peopleFrequencyHint)}</p>${!('peopleFrequency' in saved.current) && saved.current.peopleHoursPerWeek != null && saved.current.peopleHoursPerWeek > 0 ? `<p class="mm-note">${escape(c.legacyFrequencyHint)}</p>` : ''}</div>` : ''}<div class="mm-loved-ones">${draft.lovedOnes.map((person, i) => lovedOneFields(person, i, c, language, open)).join('')}</div></fieldset></details><details data-key="time" ${open.has('time') ? 'open' : ''}><summary>${c.time}</summary><fieldset><legend>${c.work}</legend>${numberField('workHours', c.hoursWeek, draft.workHours, '0', '168')}${ageField('workEndAge', c.endAge, draft.workEndAge, true, language)}</fieldset></details>${financeFormMarkup(draft, c, language, returnChoice, financePreview, Boolean(saved.current?.financeRequiresReturnReview), open, financeOpen ? message : '', busy)}<button class="mm-save" type="submit" ${busy ? 'disabled' : ''}>${c.save}</button><p role="status" aria-live="polite" class="mm-message">${escape(message)}</p></form><details class="mm-method"><summary>${c.details}</summary><p>${escape(c.expectancy)} <a href="${LIFE_SOURCE_URL}" target="_blank" rel="noreferrer">${c.source}</a></p><p>${language === 'ja' ? '時間は入力値からの概算です。資産は税引後リターンを入力し、現在価値で試算します。' : 'Time values are estimates from your inputs. Asset estimates use your after-tax return and today’s money.'}</p></details></main>`;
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
    const money = financeDialog();
    if (money) {
      applyFinanceTab(money);
      money.addEventListener('cancel', (event) => {
        event.preventDefault();
        if (!busy) closeFinance(money);
      });
      money.addEventListener('keydown', (event) => {
        const activeTab = (event.target as HTMLElement).closest(
          '[data-finance-tab]',
        );
        if (!activeTab) return;
        const tabs = [
          ...money.querySelectorAll<HTMLButtonElement>('[data-finance-tab]'),
        ];
        const index = tabs.findIndex((tab) => tab === activeTab);
        const last = tabs.length - 1;
        const next =
          event.key === 'ArrowRight'
            ? (index + 1) % tabs.length
            : event.key === 'ArrowLeft'
              ? (index + last) % tabs.length
              : event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? last
                  : -1;
        if (next < 0) return;
        event.preventDefault();
        tabs[next]?.click();
        tabs[next]?.focus({ preventScroll: true });
      });
      money.addEventListener('click', (event) => {
        const target = event.target as HTMLElement;
        if (target.closest('[data-finance-close]')) {
          closeFinance(money);
          return;
        }
        const tab =
          target.closest<HTMLButtonElement>('[data-finance-tab]')?.dataset
            .financeTab;
        if (tab !== 'basic' && tab !== 'estimate' && tab !== 'details') return;
        financeTab = tab;
        applyFinanceTab(money);
        const scroller = money.querySelector<HTMLElement>(
          '[data-finance-scroll]',
        );
        if (scroller) scroller.scrollTop = 0;
      });
    }

    const syncBirthDateDisplay = (dateInput: HTMLInputElement) => {
      const part = (
        Object.keys(birthDateFields) as (keyof BirthDateFields)[]
      ).find((key) => birthDateFieldName(key) === dateInput.name)!;
      const normalized = normalizeBirthDigits(dateInput.value);
      if (dateInput.value !== normalized) dateInput.value = normalized;
      birthDateFields[part] = normalized;
      const parsedBirthDate = parseBirthDateFields(
        birthDateFields,
        options.today(),
      );
      birthDateDraft = parsedBirthDate.date ?? '';
      const age = ageFromBirthDate(birthDateDraft, options.today());
      const profileWheel = form.querySelector<HTMLElement>(
        '[data-age-field="profileAge"]',
      );
      if (age !== null && profileWheel)
        setAgeWheelValue(profileWheel, String(age));
      if (birthDateInvalid) {
        birthDateInvalid = false;
        birthDateInvalidField = null;
        form
          .querySelectorAll('[name^="birth"][aria-invalid]')
          .forEach((field) => field.removeAttribute('aria-invalid'));
        const error = root.querySelector<HTMLElement>('#birthDate-error');
        if (error) error.textContent = '';
      }
      if (showBirthDateAssumption && parsedBirthDate.date) {
        showBirthDateAssumption = false;
        root.querySelector('#birthDate-note')?.remove();
        dateInput.setAttribute('aria-describedby', 'birthDate-error');
      }
    };
    let selectBirthFieldAfterTap: HTMLInputElement | null = null;
    form
      .querySelectorAll<HTMLInputElement>('[name^="birth"]')
      .forEach((input) => {
        input.addEventListener('focus', () => {
          if (pointerActivation) return;
          input.select();
        });
        input.addEventListener('pointerdown', () => {
          selectBirthFieldAfterTap =
            document.activeElement !== input ? input : null;
        });
      });
    form.addEventListener('click', (event) => {
      const input = (event.target as HTMLElement).closest<HTMLInputElement>(
        '[name^="birth"]',
      );
      if (input && selectBirthFieldAfterTap === input) input.select();
      selectBirthFieldAfterTap = null;
    });
    destroyAmountMasks = attachAmountMasks(
      form.querySelectorAll<HTMLInputElement>('[data-amount]'),
      () => collect(form),
    );
    destroyAgeWheels = bindAgeWheels(form, referenceAge);
    form.addEventListener('input', (event) => {
      if ((event.target as HTMLElement).closest('.mm-age-field')) return;
      const dateInput = (event.target as HTMLElement).closest<HTMLInputElement>(
        '[name^="birth"]',
      );
      if (dateInput) syncBirthDateDisplay(dateInput);
      collect(form);
      if (!document.activeElement?.matches('[data-amount]'))
        refreshFinancePreview();
    });
    form.addEventListener('change', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.name.startsWith('birth')) syncBirthDateDisplay(input);
      if (!input.closest('.mm-age-field')) return;
      if (input.name !== 'profileAge') {
        updateLovedOneAgeDependents(form, input.name, input.value);
        return;
      }
      const date = parseDate(
        birthDateForAge(Number(input.value), options.today()) ?? '',
      );
      if (!date) return;
      for (const part of ['year', 'month', 'day'] as const) {
        const value = String(date[part]).padStart(part === 'year' ? 4 : 1, '0');
        birthDateFields[part] = value;
        const field = form.querySelector<HTMLInputElement>(
          `[name="${birthDateFieldName(part)}"]`,
        );
        if (field) field.value = value;
      }
      const yearField =
        form.querySelector<HTMLInputElement>('[name="birthYear"]');
      if (yearField) syncBirthDateDisplay(yearField);
    });
    form.addEventListener('pointerdown', () => {
      pointerActivation = true;
    });
    form.addEventListener('click', () => {
      pointerActivation = false;
      if (previewUpdatePending) {
        previewUpdatePending = false;
        window.setTimeout(refreshFinancePreview, 0);
      }
    });
    form.addEventListener('pointercancel', () => {
      pointerActivation = false;
      if (previewUpdatePending) {
        previewUpdatePending = false;
        window.setTimeout(refreshFinancePreview, 0);
      }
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
        refreshPreviewWhenSafe();
      }
    });
    root
      .querySelectorAll<HTMLButtonElement>('[data-return]')
      .forEach((button) =>
        button.addEventListener('click', () => {
          collect(form);
          returnChoice = button.dataset.return as '0' | '2' | '4' | 'custom';
          if (returnChoice !== 'custom') draft.returnPct = returnChoice;
          updateReturnPreset(form, returnChoice, draft.returnPct);
          refreshPreviewWhenSafe();
        }),
      );
    form.addEventListener('change', (event) => {
      collect(form);
      if (!document.activeElement?.matches('[data-amount]')) {
        refreshPreviewWhenSafe();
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
        render(true);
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
      open.add('finance-details');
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
      const currentAge = Math.floor(
        ageFromBirthDate(birthDateDraft, options.today()) ??
          summary()?.currentAge ??
          0,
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
      open.add('finance-details');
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
    if (money && financeOpen && !money.open) {
      money.showModal();
      const scroller = money.querySelector<HTMLElement>(
        '[data-finance-scroll]',
      );
      if (scroller) scroller.scrollTop = financeScroll;
    }
  }
  function collect(form: HTMLFormElement) {
    const d = new FormData(form);
    for (const part of ['year', 'month', 'day'] as const) {
      const value = d.get(birthDateFieldName(part));
      if (value !== null) birthDateFields[part] = String(value);
    }
    birthDateDraft =
      parseBirthDateFields(birthDateFields, options.today()).date ?? '';
    const sharedFrequency = d.get('peopleFrequency');
    if (sharedFrequency !== null)
      draft.peopleFrequency = String(sharedFrequency);
    draft.workHours = String(d.get('workHours') ?? '');
    draft.workEndAge = String(d.get('workEndAge') ?? '');
    draft.annualLaborIncome = String(d.get('annualLaborIncome') ?? '');
    draft.assets = String(d.get('assets') ?? '');
    draft.returnPct = String(d.get('returnPct') ?? '');
    draft.inflation = String(d.get('inflation') ?? '');
    if (d.has('annualSpending'))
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
    const parsedBirthDate = parseBirthDateFields(
      birthDateFields,
      options.today(),
    );
    const birthDate = parsedBirthDate.date;
    birthDateInvalid = birthDate === null;
    birthDateInvalidField = parsedBirthDate.invalidField;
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
      message = birthDateInvalid
        ? t().invalidBirthDate
        : wageNeedsEndAge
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
      const section = birthDateInvalid
        ? 'profile'
        : wageNeedsEndAge
          ? 'time'
          : invalidPersonField
            ? 'people'
            : !validTimeDraft(draft)
              ? 'time'
              : 'finance';
      open.add(section);
      const hasAdvancedFinanceError =
        [
          'inflation',
          'pension',
          'otherIncome',
          'bands',
          'spendingBreakdown',
          'debts',
        ].includes(financeIssue ?? '') ||
        invalidParent ||
        invalidInheritance ||
        invalidDebtRow >= 0;
      if (birthDateInvalid) open.add('birth-precision');
      if (hasAdvancedFinanceError) open.add('finance-details');
      if (financeIssue === 'bands') open.add('finance-advanced');
      if (financeIssue === 'otherIncome' || financeIssue === 'pension')
        open.add('finance-income');
      if (financeIssue === 'debts' || invalidDebtRow >= 0) open.add('debts');
      if (
        invalidPersonField === 'personMean' ||
        invalidPersonField === 'personDeviation'
      )
        open.add(`person-advanced-${invalidLovedOne}`);
      if (invalidParent || invalidInheritance) open.add('parent-events');
      financeOpen =
        section === 'finance' ||
        (!birthDateInvalid &&
          !invalidPersonField &&
          !wageNeedsEndAge &&
          (invalidDebtRow >= 0 || invalidParent || invalidInheritance));
      if (financeOpen)
        financeTab = hasAdvancedFinanceError ? 'details' : 'basic';
      render();
      let target: HTMLElement | null = null;
      if (birthDateInvalid) {
        target = root.querySelector<HTMLInputElement>(
          `[name="${birthDateFieldName(birthDateInvalidField ?? 'year')}"]`,
        );
      } else if (invalidPersonField) {
        target = root.querySelector<HTMLElement>(
          `[${invalidPersonField === 'personAge' ? 'data-age-field' : 'name'}="${invalidPersonField}-${invalidLovedOne}"]`,
        );
      } else if (wageNeedsEndAge) {
        target = root.querySelector<HTMLInputElement>(
          '[data-age-field="workEndAge"]',
        );
      } else if (invalidDebtRow >= 0) {
        target = root.querySelector<HTMLElement>(
          `[name="${invalidDebtField}-${invalidDebtRow}"]`,
        );
      } else if (invalidParent) {
        target = spendingInvalidField(
          draft.spending[invalidSpendingRow],
          invalidSpendingRow,
        );
      } else if (invalidInheritance) {
        target = eventInvalidField('inheritance', draft.inheritanceAge);
      } else if (section === 'finance' && financeIssue === 'assets') {
        target = root.querySelector<HTMLInputElement>('[name="assets"]');
      } else if (section === 'finance' && financeIssue === 'returnPct') {
        target =
          returnChoice === 'custom'
            ? root.querySelector<HTMLInputElement>('[name="returnPct"]')
            : root.querySelector<HTMLButtonElement>('[data-return]');
      } else if (section === 'finance' && financeIssue === 'inflation') {
        target = root.querySelector<HTMLInputElement>('[name="inflation"]');
      } else if (section === 'finance' && financeIssue === 'annualSpending') {
        target = root.querySelector<HTMLInputElement>(
          '[name="annualSpending"]',
        );
      } else if (section === 'finance' && financeIssue === 'otherIncome') {
        target = root.querySelector<HTMLInputElement>('[name="otherIncome"]');
      } else if (section === 'finance' && financeIssue === 'pension') {
        target = root.querySelector<HTMLElement>(
          draft.pensionStartAge.trim()
            ? '[name="pensionAmount"]'
            : '[data-age-field="pensionStartAge"]',
        );
      } else if (
        section === 'finance' &&
        financeIssue === 'spendingBreakdown'
      ) {
        const field = !draft.spendingLiving.trim()
          ? 'spendingLiving'
          : !draft.spendingSelf.trim()
            ? 'spendingSelf'
            : !draft.spendingOthers.trim()
              ? 'spendingOthers'
              : 'annualSpending';
        target = root.querySelector<HTMLInputElement>(`[name="${field}"]`);
      } else if (section === 'finance' && financeIssue === 'laborIncome') {
        target = root.querySelector<HTMLInputElement>(
          '[name="annualLaborIncome"]',
        );
      } else if (section === 'finance' && financeIssue === 'bands') {
        target = invalidBandField(draft.bands);
      } else if (section === 'time') {
        const field = invalidTimeField(draft);
        target =
          field === 'workEndAge'
            ? root.querySelector<HTMLInputElement>(
                '[data-age-field="workEndAge"]',
              )
            : root.querySelector<HTMLInputElement>(`[name="${field}"]`);
      } else {
        const invalidBand = draft.bands.findIndex(
          (band) =>
            band.fromAge.trim() === '' ||
            !Number.isInteger(Number(band.fromAge)) ||
            Number(band.fromAge) < 0 ||
            Number(band.fromAge) > MAX_PROJECTION_AGE,
        );
        target =
          invalidBand >= 0
            ? root.querySelector<HTMLInputElement>(
                `[data-age-field="fromAge-${invalidBand}"]`,
              )
            : root.querySelector<HTMLInputElement>('[name="assets"]');
      }
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'center' });
      return;
    }
    const savedFromFinance = financeOpen;
    busy = true;
    message = language === 'ja' ? '保存中…' : 'Saving…';
    render(true);
    if (!savedFromFinance)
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
      financeOpen = false;
    } catch {
      message = t().failed;
    } finally {
      busy = false;
      render(true);
      if (savedFromFinance && !financeOpen)
        root
          .querySelector<HTMLElement>('[data-finance-open]')
          ?.focus({ preventScroll: true });
      if (!savedFromFinance)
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
    const date = parseBirthDateFields(birthDateFields, options.today()).date;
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
  function refreshFinancePreview() {
    const preview = root.querySelector<HTMLElement>('[data-finance-preview]');
    if (!preview) return;
    const openDetails = new Map(
      [
        ...preview.querySelectorAll<HTMLDetailsElement>(
          'details[data-preview-detail]',
        ),
      ].map((detail) => [detail.dataset.previewDetail!, detail.open]),
    );
    preview.innerHTML = previewMarkup();
    preview
      .querySelectorAll<HTMLDetailsElement>('details[data-preview-detail]')
      .forEach((detail) => {
        const wasOpen = openDetails.get(detail.dataset.previewDetail!);
        if (wasOpen !== undefined) detail.open = wasOpen;
      });
  }
  function refreshPreviewWhenSafe() {
    if (pointerActivation) previewUpdatePending = true;
    else refreshFinancePreview();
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
    return document.querySelector<HTMLInputElement>(
      `[data-age-field="spendingAge-${index}"]`,
    );
  return document.querySelector<HTMLInputElement>(
    `[name="spendingAmount-${index}"]`,
  );
}
function eventInvalidField(
  prefix: 'parent' | 'inheritance',
  age: string,
): HTMLInputElement | null {
  const ageValue = Number(age);
  const ageInvalid =
    age.trim() === '' ||
    !Number.isInteger(ageValue) ||
    ageValue < 0 ||
    ageValue > MAX_PROJECTION_AGE;
  return ageInvalid
    ? document.querySelector<HTMLInputElement>(
        `[data-age-field="${prefix}Age"]`,
      )
    : document.querySelector<HTMLInputElement>(`[name="${prefix}Amount"]`);
}

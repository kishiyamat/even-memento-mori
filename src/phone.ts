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
  DEFAULT_WORK_PROJECT_MONTHS,
  MAX_WORK_PROJECT_MONTHS,
  validateSettings,
  type Language,
  type Settings,
} from './settings';
import { getLifeTableDefaults } from './life-table';
import {
  LEISURE_KINDS,
  LOVED_ONE_RELATIONS,
  MAX_EVENTS_PER_YEAR,
  type LeisureKind,
} from './loved-ones';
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
import { settingsDialogMarkup } from './phone-settings-dialog';
import { copy, type Copy } from './phone-copy';
import { leisureLabels } from './plan-copy';
import { financePreviewMarkup } from './phone-finance-preview';
import {
  ageField,
  birthDateFieldName,
  birthDateFieldsMarkup,
  financeFormMarkup,
  updateReturnPreset,
  type BirthDateFields,
} from './phone-form';
import {
  cardsMarkup,
  financeResult,
  lovedProjectionMarkup,
  escape,
} from './phone-summary';
import {
  type Draft,
  type DraftBand,
  lovedOneDraft,
  parseDraft,
  nullable,
  validTimeDraft,
  RATE_PRESETS,
  type AnnualRateDraft,
  type RatePreset,
  parseWorkProjectMonths,
  invalidWorkProjectIndex,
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
  const defaultBirthDate =
    birthDateForAge(DEFAULT_STARTING_AGE, options.today()) ?? '';
  const storedProjectMonths =
    options.settings?.workProjectMonths ?? DEFAULT_WORK_PROJECT_MONTHS;
  let birthDateDraft = options.settings?.birthDate ?? defaultBirthDate;
  const initialBirthDate = parseDate(birthDateDraft);
  const birthDateFields: BirthDateFields = {
    year: initialBirthDate
      ? String(initialBirthDate.year).padStart(4, '0')
      : '',
    month: initialBirthDate ? String(initialBirthDate.month) : '',
    day: initialBirthDate ? String(initialBirthDate.day) : '',
  };
  const defaultSettings: Settings = {
    birthDate: defaultBirthDate,
    language: options.language,
    peopleHoursPerWeek: null,
    workHoursPerWeek: null,
    workEndAge: null,
    finance: null,
  };
  let showBirthDateAssumption = !options.settings;
  const saved = { current: options.settings };
  const draft: Draft = {
    workEndAge:
      options.settings?.workEndAge == null
        ? ''
        : String(options.settings.workEndAge),
    workProjectMonths: storedProjectMonths.map(String),
    workProjectUnits: storedProjectMonths.map((months) =>
      months % 12 === 0 ? 'years' : 'months',
    ),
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
      lovedOneDraft(person, options.today()),
    ),
  };
  let busy = false,
    message = '';
  let birthDateInvalid = false;
  let birthDateInvalidField: keyof BirthDateFields | null = null;
  let activeDialog: 'money' | 'settings' | null = null;
  let financeTab: 'basic' | 'estimate' | 'details' = 'basic';
  let settingsTab: 'profile' | 'people' | 'time' = 'profile';
  let financeDetail: string | null = null;
  let personIndex = 0;
  let returnFocus = '[data-settings-open="profile"]';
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
  function dialogFor(
    id: 'money' | 'settings' | null,
  ): HTMLDialogElement | null {
    return id ? root.querySelector<HTMLDialogElement>(`dialog#${id}`) : null;
  }

  function applyDialogView(dialog: HTMLDialogElement) {
    const money = dialog.id === 'money';
    const prefix = money ? 'finance' : 'settings';
    const currentTab = money ? financeTab : settingsTab;
    dialog
      .querySelectorAll<HTMLElement>(`[data-${prefix}-panel]`)
      .forEach((panel) => {
        panel.hidden =
          panel.getAttribute(`data-${prefix}-panel`) !== currentTab;
      });
    dialog
      .querySelectorAll<HTMLButtonElement>(`[data-${prefix}-tab]`)
      .forEach((tab) => {
        const selected = tab.getAttribute(`data-${prefix}-tab`) === currentTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
    if (!money) return;
    const index = dialog.querySelector<HTMLElement>(
      '[data-finance-detail-index]',
    );
    if (index) index.hidden = financeDetail !== null;
    dialog
      .querySelectorAll<HTMLElement>('[data-finance-detail-page]')
      .forEach((page) => {
        page.hidden = page.dataset.financeDetailPage !== financeDetail;
      });
  }

  function closeDialog(dialog: HTMLDialogElement) {
    activeDialog = null;
    dialog.close();
    root
      .querySelector<HTMLElement>(returnFocus)
      ?.focus({ preventScroll: true });
  }

  async function changeLanguage(nextLanguage: Language) {
    if (busy || nextLanguage === language) return;
    const previousLanguage = language;
    const base = saved.current ?? defaultSettings;
    language = nextLanguage;
    busy = true;
    message = '';
    render(true);
    try {
      const next = validateSettings(
        { ...base, language: nextLanguage },
        options.today(),
      );
      if (!next) throw new Error('Invalid settings');
      await options.save(next);
      saved.current = next;
    } catch {
      language = previousLanguage;
      message = t().failed;
    } finally {
      busy = false;
      render(true);
      root
        .querySelector<HTMLElement>(`[data-language="${nextLanguage}"]`)
        ?.focus({ preventScroll: true });
    }
  }

  root.addEventListener('click', (event) => {
    const trigger = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-finance-open],[data-settings-open]',
    );
    if (!trigger || activeDialog) return;
    message = '';
    if (trigger.hasAttribute('data-finance-open')) {
      activeDialog = 'money';
      returnFocus = '[data-finance-open]';
      financeTab = saved.current?.finance ? 'estimate' : 'basic';
      financeDetail = null;
    } else {
      activeDialog = 'settings';
      const page = trigger.dataset.settingsOpen;
      settingsTab = page === 'people' || page === 'time' ? page : 'profile';
      returnFocus = `[data-settings-open="${settingsTab}"]`;
    }
    const dialog = dialogFor(activeDialog);
    if (!dialog) return;
    applyDialogView(dialog);
    dialog.querySelector('[role="status"]')?.replaceChildren();
    dialog.showModal();
  });

  function render(restoreScroll = false) {
    destroyAmountMasks?.();
    destroyAmountMasks = null;
    destroyAgeWheels?.();
    destroyAgeWheels = null;
    const scrollTop = window.scrollY;
    const dialogScroll =
      dialogFor(activeDialog)?.querySelector<HTMLElement>(
        '[data-finance-scroll],[data-settings-scroll]',
      )?.scrollTop ?? 0;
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
    const personSelector =
      draft.lovedOnes.length > 1
        ? `<label>${escape(c.people)}<select data-person-index>${draft.lovedOnes.map((person, index) => `<option value="${index}" ${personIndex === index ? 'selected' : ''}>${escape(person.initials || `${c.people} ${index + 1}`)}</option>`).join('')}</select></label>`
        : '';
    const profileMarkup = `<section class="mm-profile-fields" aria-labelledby="profile-heading"><h2 id="profile-heading">${escape(c.profile)}</h2>${ageField('profileAge', c.personAge, String(referenceAge), false, language)}<details data-key="birth-precision" ${open.has('birth-precision') ? 'open' : ''}><summary>${escape(c.birthDateDetails)}</summary>${birthDateFieldsMarkup(birthDateFields, c, birthDateInvalidField, birthDateInvalid ? c.invalidBirthDate : '', showBirthDateAssumption ? c.assumedBirthDate : '')}</details></section><details class="mm-method"><summary>${escape(c.details)}</summary><p>${escape(c.expectancy)} <a href="${LIFE_SOURCE_URL}" target="_blank" rel="noreferrer">${c.source}</a></p><p>${escape(c.projectionMethodHint)}</p></details>`;
    const savedPeople = p?.lovedOnes.length
      ? `<details data-key="people-estimate" ${open.has('people-estimate') ? 'open' : ''}><summary>${language === 'ja' ? '大切な人との予定の試算' : 'Projected events together'}</summary>${lovedProjectionMarkup(p, c, language, fmt, peopleCount)}</details>`
      : '';
    const peopleMarkup = `<fieldset class="mm-people-fieldset"><div class="mm-people-toolbar"><button type="button" class="mm-loved-one-add">＋ ${escape(c.addLovedOne)}</button>${personSelector}</div><div class="mm-loved-ones">${draft.lovedOnes.map((person, i) => lovedOneFields(person, i, c, language, open)).join('')}</div>${savedPeople}</fieldset>`;
    const workProjectFields = draft.workProjectMonths
      .map((months, index) => {
        const unit = draft.workProjectUnits[index] ?? 'months';
        const value = Number(months) / (unit === 'years' ? 12 : 1);
        return `<div class="mm-work-project"><label for="workProjectMonths-${index}">${escape(c.project)} ${index + 1}</label><span class="mm-work-project__control"><input id="workProjectMonths-${index}" name="workProjectMonths-${index}" type="number" inputmode="decimal" min="1" max="${unit === 'years' ? MAX_WORK_PROJECT_MONTHS / 12 : MAX_WORK_PROJECT_MONTHS}" step="any" aria-label="${escape(c.project)} ${index + 1} duration" value="${Number.isFinite(value) ? escape(String(value)) : escape(months)}"><label for="workProjectUnit-${index}" class="sr-only">${escape(c.project)} ${index + 1} ${escape(c.durationUnit)}</label><select id="workProjectUnit-${index}" name="workProjectUnit-${index}"><option value="months" ${unit === 'months' ? 'selected' : ''}>${escape(c.monthsUnit)}</option><option value="years" ${unit === 'years' ? 'selected' : ''}>${escape(c.yearsUnit)}</option></select></span></div>`;
      })
      .join('');
    const workMarkup = `<fieldset><legend>${escape(c.work)}</legend>${ageField('workEndAge', c.endAge, draft.workEndAge, true, language)}<p class="mm-note">${escape(c.workScenarioHint)}</p><details class="mm-work-project-settings" data-key="work-projects" ${open.has('work-projects') ? 'open' : ''}><summary>${escape(c.workProjects)}</summary><div class="mm-work-projects">${workProjectFields}</div></details></fieldset>`;
    const savedFinanceDetail = p?.finance
      ? financeResult(
          p.finance,
          p.financeWithInheritance,
          language,
          c,
          currency,
        )
      : '';
    root.innerHTML = `<main class="mm-phone"><header><h1>${escape(c.title)}</h1><div class="mm-home-actions"><div class="mm-language-switch" role="group" aria-label="${language === 'ja' ? '表示言語' : 'Display language'}"><button type="button" data-language="ja" aria-pressed="${language === 'ja'}">日本語</button><button type="button" data-language="en" aria-pressed="${language === 'en'}">EN</button></div><button type="button" class="mm-home-settings" data-settings-open="profile" aria-haspopup="dialog" aria-controls="settings">${escape(c.settings)}</button></div></header>${cards}<p class="mm-message" role="status" aria-live="polite">${activeDialog ? '' : escape(message)}</p><form novalidate>${settingsDialogMarkup(c, language, profileMarkup, peopleMarkup, workMarkup, activeDialog === 'settings' ? message : '', busy)}${financeFormMarkup(draft, c, language, returnChoice, financePreview + savedFinanceDetail, Boolean(saved.current?.financeRequiresReturnReview), open, activeDialog === 'money' ? message : '', busy)}</form></main>`;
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
    for (const id of ['money', 'settings'] as const) {
      const dialog = dialogFor(id);
      if (!dialog) continue;
      applyDialogView(dialog);
      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        if (!busy) closeDialog(dialog);
      });
      dialog.addEventListener('keydown', (event) => {
        const selector = '[data-finance-tab],[data-settings-tab]';
        const activeTab = (event.target as HTMLElement).closest(selector);
        if (!activeTab) return;
        const tabs = [...dialog.querySelectorAll<HTMLButtonElement>(selector)];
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
      dialog.addEventListener('click', (event) => {
        const target = event.target as HTMLElement;
        if (target.closest('[data-finance-close],[data-settings-close]')) {
          closeDialog(dialog);
          return;
        }
        const finance =
          target.closest<HTMLElement>('[data-finance-tab]')?.dataset.financeTab;
        const settings = target.closest<HTMLElement>('[data-settings-tab]')
          ?.dataset.settingsTab;
        const detail = target.closest<HTMLElement>('[data-finance-detail]')
          ?.dataset.financeDetail;
        if (
          finance === 'basic' ||
          finance === 'estimate' ||
          finance === 'details'
        ) {
          financeTab = finance;
          financeDetail = null;
        } else if (
          settings === 'profile' ||
          settings === 'people' ||
          settings === 'time'
        ) {
          settingsTab = settings;
        } else if (detail) {
          financeDetail = detail;
        } else if (target.closest('[data-finance-detail-back]')) {
          financeDetail = null;
        } else return;
        applyDialogView(dialog);
        const scroller = dialog.querySelector<HTMLElement>(
          '[data-finance-scroll],[data-settings-scroll]',
        );
        if (scroller) scroller.scrollTop = 0;
        if (detail)
          dialog
            .querySelector<HTMLButtonElement>(
              '[data-finance-detail-back]:not([hidden])',
            )
            ?.focus({ preventScroll: true });
      });
    }
    const personNav = form.querySelector<HTMLSelectElement>(
      '[data-person-index]',
    );
    const showPerson = () =>
      form
        .querySelectorAll<HTMLElement>('.mm-loved-row')
        .forEach((row, index) => {
          row.hidden = index !== personIndex;
        });
    showPerson();
    personNav?.addEventListener('change', () => {
      personIndex = Number(personNav.value);
      showPerson();
    });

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
      if ((event.target as HTMLElement).matches('[name^="workProjectUnit-"]'))
        return;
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
      const changed = event.target;
      if (
        changed instanceof HTMLSelectElement &&
        /^workProjectUnit-\d+$/u.test(changed.name)
      ) {
        const index = Number(changed.name.slice('workProjectUnit-'.length));
        collect(form, index);
        render(true);
        root
          .querySelector<HTMLSelectElement>(`[name="${changed.name}"]`)
          ?.focus({ preventScroll: true });
        return;
      }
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
        (/^person(?:TripsPerYear|MealsPerYear|Leisure-).*Preset-\d+$/u.test(
          event.target.name,
        ) ||
          event.target.name.startsWith('person-'))
      ) {
        render(true);
        root
          .querySelector<HTMLSelectElement>(`[name="${event.target.name}"]`)
          ?.focus({ preventScroll: true });
        return;
      }
      if (
        event.target instanceof HTMLSelectElement &&
        event.target.name === 'currency'
      )
        render(true);
    });
    root
      .querySelectorAll<HTMLButtonElement>('[data-language]')
      .forEach((button) =>
        button.addEventListener(
          'click',
          () => void changeLanguage(button.dataset.language as Language),
        ),
      );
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
        tripsPerYear: { preset: 'unset', customValue: '' },
        mealsPerYear: { preset: 'unset', customValue: '' },
        leisurePerYear: Object.fromEntries(
          LEISURE_KINDS.map((kind) => [
            kind,
            { preset: 'unset', customValue: '' },
          ]),
        ),
      });
      personIndex = draft.lovedOnes.length - 1;
      render();
    });
    form.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        '[data-remove-loved]',
      );
      if (!button) return;
      collect(form);
      draft.lovedOnes.splice(Number(button.dataset.removeLoved), 1);
      personIndex = Math.max(
        0,
        Math.min(personIndex, draft.lovedOnes.length - 1),
      );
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
    const dialog = dialogFor(activeDialog);
    if (dialog && !dialog.open) {
      dialog.showModal();
      const scroller = dialog.querySelector<HTMLElement>(
        '[data-finance-scroll],[data-settings-scroll]',
      );
      if (scroller) scroller.scrollTop = dialogScroll;
    }
  }
  function collect(form: HTMLFormElement, preserveWorkUnitIndex = -1) {
    const d = new FormData(form);
    for (const part of ['year', 'month', 'day'] as const) {
      const value = d.get(birthDateFieldName(part));
      if (value !== null) birthDateFields[part] = String(value);
    }
    birthDateDraft =
      parseBirthDateFields(birthDateFields, options.today()).date ?? '';
    draft.workEndAge = String(d.get('workEndAge') ?? '');
    draft.workProjectUnits = draft.workProjectUnits.map((_, index) =>
      String(
        d.get(`workProjectUnit-${index}`) ?? draft.workProjectUnits[index],
      ) === 'years'
        ? 'years'
        : 'months',
    );
    draft.workProjectMonths = draft.workProjectMonths.map((months, index) => {
      if (index === preserveWorkUnitIndex) return months;
      const raw = String(d.get(`workProjectMonths-${index}`) ?? '');
      if (!raw.trim()) return '';
      const value =
        Number(raw) * (draft.workProjectUnits[index] === 'years' ? 12 : 1);
      return String(value);
    });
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
      tripsPerYear: collectAnnualRate(
        d,
        `personTripsPerYear`,
        i,
        person.tripsPerYear,
      ),
      mealsPerYear: collectAnnualRate(
        d,
        `personMealsPerYear`,
        i,
        person.mealsPerYear,
      ),
      leisurePerYear: Object.fromEntries(
        LEISURE_KINDS.map((kind) => [
          kind,
          collectAnnualRate(
            d,
            `personLeisure-${kind}`,
            i,
            person.leisurePerYear[kind],
          ),
        ]),
      ),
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
    if (!activeDialog) return;
    collect(form);
    const money = activeDialog === 'money';
    const today = options.today();
    const parsed = parseDraft(draft, returnChoice, today);
    const base = saved.current ?? defaultSettings;
    const dob = parseBirthDateFields(birthDateFields, today);
    const workEndAge = money ? base.workEndAge : nullable(draft.workEndAge);
    const finance = money ? parsed.finance : base.finance;
    if ((finance?.annualLaborIncome ?? 0) > 0 && workEndAge === null) {
      activeDialog = 'settings';
      settingsTab = 'time';
      returnFocus = '[data-settings-open="time"]';
      showError(t().workEndRequired, '[data-age-field="workEndAge"]');
      return;
    }

    if (!money && !dob.date) {
      birthDateInvalid = true;
      birthDateInvalidField = dob.invalidField;
      settingsTab = 'profile';
      open.add('birth-precision');
      showError(
        t().invalidBirthDate,
        `[name="${birthDateFieldName(dob.invalidField ?? 'year')}"]`,
      );
      return;
    }
    if (!money && parsed.invalidPersonField) {
      settingsTab = 'people';
      personIndex = parsed.invalidLovedOne;
      const field = parsed.invalidPersonField;
      if (field === 'personMean' || field === 'personDeviation')
        open.add(`person-advanced-${personIndex}`);
      if (field.startsWith('personLeisure-'))
        open.add(`leisure-${personIndex}`);
      const attr = field === 'personAge' ? 'data-age-field' : 'name';
      const rate = rateDraftForField(draft.lovedOnes[personIndex], field);
      showError(
        rate
          ? rate.preset === 'custom' && !rate.customValue.trim()
            ? t().customRateEmpty
            : t().invalidEventRate
          : t().personValidation,
        `[${attr}="${field}-${personIndex}"]`,
      );
      return;
    }
    if (!money && !validTimeDraft(draft)) {
      settingsTab = 'time';
      showError(t().invalid, '[data-age-field="workEndAge"]');
      return;
    }
    const workProjectMonths = parseWorkProjectMonths(draft);
    if (!money && !workProjectMonths) {
      settingsTab = 'time';
      open.add('work-projects');
      const index = invalidWorkProjectIndex(draft);
      showError(t().workProjectInvalid, `[name="workProjectMonths-${index}"]`);
      return;
    }

    if (money && !parsed.financeComplete) {
      const issue = parsed.financeIssue;
      financeTab = 'details';
      let selector: string | null = null;
      let target: (() => HTMLElement | null) | undefined;
      message = issue ? financeIssueMessage(issue, language) : t().invalid;
      if (parsed.invalidDebtRow >= 0) {
        financeDetail = 'debts';
        selector = `[name="${parsed.invalidDebtField}-${parsed.invalidDebtRow}"]`;
        message = t().invalidDebt;
      } else if (parsed.invalidSpendingRow >= 0) {
        financeDetail = 'events';
        const index = parsed.invalidSpendingRow;
        target = () => spendingInvalidField(draft.spending[index], index);
        message = t().invalidSpending;
      } else if (parsed.inheritance === null) {
        financeDetail = 'events';
        target = () => eventInvalidField('inheritance', draft.inheritanceAge);
        message = t().invalidInheritanceEvent;
      } else if (issue === 'pension' || issue === 'otherIncome') {
        financeDetail = 'income';
        selector =
          issue === 'otherIncome'
            ? '[name="otherIncome"]'
            : draft.pensionStartAge.trim()
              ? '[name="pensionAmount"]'
              : '[data-age-field="pensionStartAge"]';
      } else if (issue === 'inflation') {
        financeDetail = 'assumptions';
        selector = '[name="inflation"]';
      } else if (issue === 'spendingBreakdown') {
        financeDetail = 'spending';
        selector = '[name="spendingLiving"]';
      } else if (issue === 'bands') {
        financeDetail = 'bands';
        target = () => invalidBandField(draft.bands);
      } else {
        financeTab = 'basic';
        financeDetail = null;
        selector =
          issue === 'returnPct'
            ? returnChoice === 'custom'
              ? '[name="returnPct"]'
              : '[data-return]'
            : `[name="${issue === 'laborIncome' ? 'annualLaborIncome' : issue === 'annualSpending' ? 'annualSpending' : 'assets'}"]`;
      }
      render();
      focusField(
        target?.() ??
          (selector ? root.querySelector<HTMLElement>(selector) : null),
      );
      return;
    }

    const next = validateSettings(
      money
        ? {
            ...base,
            finance,
            currency: draft.currency,
            financeRequiresReturnReview: undefined,
          }
        : {
            ...base,
            birthDate: dob.date,
            language,
            workEndAge,
            workProjectMonths: workProjectMonths!,
            lovedOnes: parsed.lovedOnes,
          },
      today,
    );
    if (!next) {
      showError(t().invalid);
      return;
    }
    busy = true;
    message = language === 'ja' ? '保存中…' : 'Saving…';
    render();
    try {
      await options.save(next);
      saved.current = next;
      if (!money) {
        draft.lovedOnes = (next.lovedOnes ?? []).map((person) =>
          lovedOneDraft(person, today),
        );
        personIndex = Math.max(
          0,
          Math.min(personIndex, draft.lovedOnes.length - 1),
        );
      }
      message = t().saved;
      activeDialog = null;
    } catch {
      message = t().failed;
    } finally {
      busy = false;
      render();
      if (!activeDialog)
        root
          .querySelector<HTMLElement>(returnFocus)
          ?.focus({ preventScroll: true });
    }
  }

  function focusField(target: HTMLElement | null) {
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest' });
  }

  function showError(text: string, selector?: string) {
    message = text;
    render();
    if (selector) focusField(root.querySelector<HTMLElement>(selector));
  }

  function summary() {
    return saved.current &&
      isBirthDate(saved.current.birthDate, options.today())
      ? calculateProjection(saved.current, options.today())
      : null;
  }
  function previewMarkup() {
    const parsed = parseDraft(draft, returnChoice, options.today());
    const date = saved.current?.birthDate ?? defaultBirthDate;
    const workEndAge = saved.current?.workEndAge ?? null;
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
                workEndAge,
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
      workEndAge,
    );
    return (parsed.finance.annualLaborIncome ?? 0) > 0 && workEndAge === null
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
    const savedDetail =
      preview.querySelector('.mm-finance-result')?.outerHTML ?? '';
    preview.innerHTML = previewMarkup() + savedDetail;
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
    const section = root.querySelector('.mm-dashboard');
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
  const leisureMarkup = LEISURE_KINDS.map((kind) =>
    eventRateControl(
      person.leisurePerYear[kind],
      `personLeisure-${kind}`,
      i,
      leisureLabels[language][kind],
      c,
    ),
  ).join('');
  return `<article class="mm-loved-row">
    <div class="mm-loved-row__inputs">
      <label>${escape(c.initials)}<input name="personInitials-${i}" type="text" maxlength="12" autocomplete="off" value="${escape(person.initials)}" placeholder="K.T."></label>
      <label>${escape(c.relationship)}<select name="personRelation-${i}"><option value="">${escape(c.peopleUnset)}</option>${relation}</select></label>
      <div class="mm-loved-events"><div class="mm-event-rates">${eventRateControl(person.tripsPerYear, 'personTripsPerYear', i, c.tripsPerYear, c)}${eventRateControl(person.mealsPerYear, 'personMealsPerYear', i, c.mealsPerYear, c)}</div><p>${escape(c.eventRateExample)}</p><details class="mm-leisure-settings" data-key="leisure-${i}" ${open.has(`leisure-${i}`) ? 'open' : ''}><summary>${escape(c.leisureAdd)}</summary><div class="mm-event-rates mm-event-rates--leisure">${leisureMarkup}</div></details></div>
    </div>
    ${ageField(`personAge-${i}`, c.personAge, person.age, false, language)}
    <div class="mm-loved-row__actions"><details class="mm-person-advanced" data-key="person-advanced-${i}" ${open.has(`person-advanced-${i}`) ? 'open' : ''}><summary>${escape(c.personAdvanced)}</summary><label>${escape(c.lifespanMean)}<input name="personMean-${i}" type="number" inputmode="decimal" min="${person.age || 0}" max="150" step="any" value="${escape(person.meanAge)}" placeholder="${defaultMean}"></label><label>${escape(c.deviation)}<input name="personDeviation-${i}" type="number" inputmode="decimal" min="0" max="50" step="any" value="${escape(person.standardDeviation)}" placeholder="${defaults?.standardDeviation ?? ''}"></label><p class="mm-note">${language === 'ja' ? '空欄には年齢別の初期値が適用されます。' : 'Blank fields use defaults for the current age.'}</p></details><button type="button" class="mm-remove-loved" data-remove-loved="${i}">${escape(c.remove)}</button></div>
  </article>`;
}

const ratePresetCopyKey = {
  unset: 'ratePresetUnset',
  everyTwoYears: 'ratePresetEveryTwoYears',
  yearly: 'ratePresetYearly',
  semiannual: 'ratePresetSemiannual',
  monthly: 'ratePresetMonthly',
  weekly: 'ratePresetWeekly',
  daily: 'ratePresetDaily',
  none: 'ratePresetNone',
  custom: 'ratePresetCustom',
} as const satisfies Record<RatePreset, keyof Copy>;

function eventRateControl(
  rate: AnnualRateDraft | undefined,
  nameBase: string,
  personIndex: number,
  label: string,
  c: Copy,
) {
  const current = rate ?? { preset: 'unset', customValue: '' };
  const selectName = `${nameBase}Preset-${personIndex}`;
  const inputName = `${nameBase}-${personIndex}`;
  return `<div class="mm-event-rate"><label for="${escape(selectName)}">${escape(label)}</label><select id="${escape(selectName)}" name="${escape(selectName)}">${RATE_PRESETS.map((preset) => `<option value="${preset}" ${current.preset === preset ? 'selected' : ''}>${escape(c[ratePresetCopyKey[preset]])}</option>`).join('')}</select>${current.preset === 'custom' ? `<label class="mm-event-rate__custom"><span class="sr-only">${escape(label)} · ${escape(c.ratePresetCustom)}</span><input name="${escape(inputName)}" type="number" inputmode="decimal" min="0" max="${MAX_EVENTS_PER_YEAR}" step="any" aria-label="${escape(label)} · ${escape(c.ratePresetCustom)}" value="${escape(current.customValue)}"><span>${escape(c.annualUnit)}</span></label>` : ''}</div>`;
}

function collectAnnualRate(
  data: FormData,
  nameBase: string,
  personIndex: number,
  previous?: AnnualRateDraft,
): AnnualRateDraft {
  const presetValue = data.get(`${nameBase}Preset-${personIndex}`);
  const customValue = data.get(`${nameBase}-${personIndex}`);
  return {
    preset:
      typeof presetValue === 'string' &&
      RATE_PRESETS.includes(presetValue as RatePreset)
        ? (presetValue as RatePreset)
        : (previous?.preset ?? 'unset'),
    customValue:
      typeof customValue === 'string'
        ? customValue
        : (previous?.customValue ?? ''),
  };
}

function rateDraftForField(
  person: Draft['lovedOnes'][number],
  field: string,
): AnnualRateDraft | undefined {
  if (field === 'personTripsPerYear') return person.tripsPerYear;
  if (field === 'personMealsPerYear') return person.mealsPerYear;
  const match = /^personLeisure-(movies|concerts|outings|sports)$/u.exec(field);
  return match ? person.leisurePerYear[match[1] as LeisureKind] : undefined;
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

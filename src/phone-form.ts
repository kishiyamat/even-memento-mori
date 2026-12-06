import {
  MAX_PROJECTION_AGE,
  MAX_FINANCE_RATE_PCT,
  MIN_FINANCE_RATE_PCT,
  SPENDING_PURPOSES,
  SPENDING_RECIPIENTS,
  type SpendingRecipient,
} from './finance';
import { formatAmountDraft } from './amount';
import { currencyChoices } from './currency';
import { escape } from './phone-summary';
import type { Copy } from './phone-copy';
import { DEFAULT_STARTING_AGE, type Language } from './settings';
import type { Draft, DraftBand } from './phone-draft';

export type ReturnChoice = '0' | '2' | '4' | 'custom' | null;

export type BirthDateFields = { year: string; month: string; day: string };
const BIRTH_DATE_FIELD_NAMES: Record<keyof BirthDateFields, string> = {
  year: 'birthYear',
  month: 'birthMonth',
  day: 'birthDay',
};

export function birthDateFieldName(part: keyof BirthDateFields): string {
  return BIRTH_DATE_FIELD_NAMES[part];
}

export function birthDateFieldsMarkup(
  fields: BirthDateFields,
  c: Copy,
  invalidField: keyof BirthDateFields | null,
  error: string,
  assumption: string,
  profileAge: string,
): string {
  const input = (
    part: keyof BirthDateFields,
    label: string,
    maxLength: number,
    placeholder: string,
  ) =>
    `<label class="mm-birth-part"><span>${escape(label)}</span><input name="${birthDateFieldName(part)}" type="text" inputmode="numeric" autocomplete="off" maxlength="${maxLength}" value="${escape(fields[part])}" placeholder="${placeholder}" aria-describedby="birthDate-error"${invalidField === part ? ' aria-invalid="true"' : ''}></label>`;
  return `<section class="mm-profile-fields" aria-labelledby="profile-heading"><h2 id="profile-heading">${escape(c.profile)}<small data-profile-age>${escape(profileAge)}</small></h2><fieldset class="mm-birth-date"><legend>${escape(c.birthDate)}</legend>${input('year', c.birthYear, 4, 'YYYY')}<span aria-hidden="true">/</span>${input('month', c.birthMonth, 2, 'MM')}<span aria-hidden="true">/</span>${input('day', c.birthDay, 2, 'DD')}</fieldset><span id="birthDate-error" class="mm-field-error" role="alert">${escape(error)}</span>${assumption ? `<p id="birthDate-note" class="mm-note">${escape(assumption)}</p>` : ''}</section>`;
}

export function financeFormMarkup(
  draft: Draft,
  c: Copy,
  language: Language,
  returnChoice: ReturnChoice,
  financePreview: string,
  returnReview: boolean,
  open: Set<string>,
): string {
  const spendingBreakdown = draft.splitEnabled
    ? [
        amountField(
          'spendingLiving',
          c.spendingPurposeNames.living,
          draft.spendingLiving,
        ),
        amountField(
          'spendingSelf',
          c.spendingPurposeNames.self,
          draft.spendingSelf,
        ),
        amountField(
          'spendingOthers',
          c.spendingPurposeNames.others,
          draft.spendingOthers,
        ),
      ].join('')
    : '';
  const incomeDetails = [
    `<details class="mm-advanced" data-key="finance-income" ${open.has('finance-income') ? 'open' : ''}>`,
    `<summary>${language === 'ja' ? '年金などの収入' : 'Pension and other income'}</summary>`,
    amountField(
      'otherIncome',
      `${c.otherIncome} (${draft.currency})`,
      draft.otherIncome,
    ),
    `<p class="mm-note">${escape(c.otherIncomeHint)}</p>`,
    `<fieldset class="mm-pension"><legend>${escape(c.pension)}</legend>`,
    ageField(
      'pensionStartAge',
      c.pensionAge,
      draft.pensionStartAge,
      true,
      language,
    ),
    amountField(
      'pensionAmount',
      `${c.pensionAmount} (${draft.currency})`,
      draft.pensionAmount,
    ),
    `<p class="mm-note">${escape(c.pensionHint)} <a href="https://www.nenkin.go.jp/denshibenri_kojin/n_net/introduction/estimatedamount.html" target="_blank" rel="noreferrer">${language === 'ja' ? 'ねんきんネットの試算' : 'Japan Pension Service estimates'}</a></p>`,
    '</fieldset></details>',
  ].join('');
  const advancedDetails = [
    `<details class="mm-advanced" data-key="finance-advanced" ${open.has('finance-advanced') ? 'open' : ''}>`,
    `<summary>${language === 'ja' ? '将来の支出・収入を設定' : 'Set future spending and income'}</summary>`,
    `<p class="mm-note">${language === 'ja' ? '選択した年齢から、年間支出と収入の両方が切り替わります。' : 'From the selected age, both annual spending and income change.'}</p>`,
    `<div class="mm-bands">${draft.bands.map((b, i) => bandFields(b, i, c, draft.currency, language)).join('')}</div>`,
    draft.bands.length === 0
      ? `<button type="button" class="mm-add">＋ ${escape(c.addBand)}</button>`
      : '',
    '</details>',
  ].join('');
  const debts = [
    `<details class="mm-debts" data-key="debts" ${draft.debts.length || open.has('debts') ? 'open' : ''}>`,
    `<summary>${escape(c.debts)}</summary>`,
    `<p class="mm-note">${escape(c.debtHint)}</p>`,
    `<div class="mm-debt-rows">${draft.debts.map((row, i) => debtFields(row, i, c, draft.currency)).join('')}</div>`,
    `<button type="button" class="mm-debt-add">＋ ${escape(c.debtAdd)}</button>`,
    '</details>',
  ].join('');
  const parentEvents = [
    `<details class="mm-parent-events" data-key="parent-events" ${open.has('parent-events') ? 'open' : ''}>`,
    `<summary>${escape(language === 'ja' ? '大きな支出・相続' : 'Large expenses & inheritance')}</summary>`,
    `<p class="mm-note">${escape(c.selfFundedHint)} ${escape(c.eventAgeHint)}</p>`,
    `<div class="mm-spending-rows">${draft.spending.map((row, i) => spendingFields(row, i, c, draft.currency, language, draft.lovedOnes)).join('')}</div>`,
    `<button type="button" class="mm-spending-add">＋ ${escape(c.addSpending)}</button>`,
    `<p class="mm-note">${escape(c.recipientHint)}</p>`,
    eventFields(
      'inheritance',
      c.inheritance,
      draft.inheritanceAge,
      draft.inheritanceAmount,
      c,
      draft.currency,
      language,
    ),
    `<p class="mm-note">${escape(c.inheritanceHint)}</p>`,
    '</details>',
  ].join('');

  return [
    `<section class="mm-money" id="money"><h2>${c.money}</h2>`,
    returnReview ? `<p class="mm-note">${escape(c.returnReview)}</p>` : '',
    `<div class="mm-finance-basics">`,
    amountField(
      'assets',
      `${c.assets.replace(/\s*\([^)]*\)/, '')} (${draft.currency})`,
      draft.assets,
    ),
    returnPicker(returnChoice, draft.returnPct, c.returnPct, language),
    draft.splitEnabled
      ? `<p class="mm-spending-indicator">${escape(language === 'ja' ? '年間支出は内訳の合計を使用' : 'Uses spending breakdown for annual spending')}</p>`
      : amountField(
          'annualSpending',
          `${c.annualSpending} (${draft.currency})`,
          draft.annualSpending,
        ),
    amountField(
      'annualLaborIncome',
      `${c.laborIncome} (${language === 'ja' ? `任意・${draft.currency}` : `optional, ${draft.currency}`})`,
      draft.annualLaborIncome,
    ),
    `<p class="mm-note mm-labor-note">${escape(language === 'ja' ? '手取り給与は設定した退職年齢まで計上します。' : 'After-tax salary is counted through your work end age.')}</p>`,
    `</div><div data-finance-preview>${financePreview}</div>`,
    `<details class="mm-finance-details" data-key="finance-details" ${open.has('finance-details') ? 'open' : ''}>`,
    `<summary><span>${language === 'ja' ? '詳細設定' : 'Detailed settings'}</span><small>${language === 'ja' ? '年金・ローン' : 'Pensions & loans'}</small></summary>`,
    `<label>${escape(c.currency)}<select name="currency">${currencyChoices()
      .map(
        (code) =>
          `<option value="${escape(code)}" ${draft.currency === code ? 'selected' : ''}>${escape(code)}</option>`,
      )
      .join('')}</select></label>`,
    `<p class="mm-note">${escape(c.currencyNote)}</p>`,
    numberField(
      'inflation',
      c.inflation,
      draft.inflation,
      String(MIN_FINANCE_RATE_PCT),
      String(MAX_FINANCE_RATE_PCT),
      '0',
    ),
    `<label class="mm-toggle"><input type="checkbox" name="splitEnabled" ${draft.splitEnabled ? 'checked' : ''}><span>${escape(c.spendingBreakdown)}</span></label>`,
    draft.splitEnabled
      ? [
          `<p class="mm-note">${escape(language === 'ja' ? '内訳の合計が年間支出として試算されます。無効にすると保存済みの年間支出に戻ります。' : 'The category sum is used as annual spending. Turning this off restores the saved annual amount.')}</p>`,
          spendingBreakdown,
        ].join('')
      : '',
    incomeDetails,
    advancedDetails,
    debts,
    parentEvents,
    '</details></section>',
  ].join('');
}

export function numberField(
  name: string,
  label: string,
  value: string,
  min: string,
  max?: string,
  placeholder = '',
) {
  return `<label>${escape(label)}<input name="${name}" type="number" inputmode="decimal" min="${min}" ${max ? `max="${max}"` : ''} step="any" value="${escape(value)}" placeholder="${placeholder}"></label>`;
}

export function ageField(
  name: string,
  label: string,
  value: string,
  optional: boolean,
  language: Language,
) {
  const selected = value.trim() ? value : '';
  const age = selected ? Number(selected) : DEFAULT_STARTING_AGE;
  const displayed = selected
    ? `${selected}${language === 'ja' ? '歳' : ' years old'}`
    : language === 'ja'
      ? '未設定'
      : 'Not set';
  const decrease = language === 'ja' ? '1歳下げる' : 'Decrease age by 1';
  const increase = language === 'ja' ? '1歳上げる' : 'Increase age by 1';
  const clear = language === 'ja' ? '年齢を未設定にする' : 'Clear age';
  return `<div class="mm-age-field"><span>${escape(label)}</span><input type="hidden" name="${name}" value="${escape(selected)}"><output class="mm-age-value" data-age-value="${name}" aria-live="polite">${escape(displayed)}</output><div class="mm-age-control"><button type="button" data-age-step="-1" data-age-name="${name}" aria-label="${escape(decrease)}">−</button><input type="range" min="0" max="${MAX_PROJECTION_AGE}" step="1" value="${Number.isFinite(age) ? Math.max(0, Math.min(MAX_PROJECTION_AGE, age)) : DEFAULT_STARTING_AGE}" data-age-field="${name}" aria-label="${escape(label)}" aria-valuetext="${escape(displayed)}"><button type="button" data-age-step="1" data-age-name="${name}" aria-label="${escape(increase)}">+</button>${optional ? `<button type="button" data-age-clear="${name}" aria-label="${escape(clear)}">${language === 'ja' ? 'クリア' : 'Clear'}</button>` : ''}</div></div>`;
}

function amountField(name: string, label: string, value: string) {
  return `<label>${escape(label)}<input data-amount name="${name}" type="text" inputmode="numeric" autocomplete="off" value="${escape(formatAmountDraft(value))}"></label>`;
}

export function updateReturnPreset(
  root: ParentNode,
  choice: ReturnChoice,
  customValue?: string,
): void {
  root
    .querySelectorAll<HTMLButtonElement>('[data-return]')
    .forEach((button) => {
      const selected = button.dataset.return === choice;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });

  const custom = root.querySelector<HTMLInputElement>('[data-return-custom]');
  const hidden = root.querySelector<HTMLInputElement>('[data-return-hidden]');
  if (!custom || !hidden) return;

  const isCustom = choice === 'custom';
  if (customValue !== undefined) custom.value = customValue;
  custom.disabled = !isCustom;
  if (isCustom) hidden.removeAttribute('name');
  else custom.removeAttribute('name');
  if (isCustom) custom.name = 'returnPct';
  else hidden.name = 'returnPct';
  custom.closest('label')?.toggleAttribute('hidden', !isCustom);
  custom.setAttribute('aria-hidden', String(!isCustom));
  hidden.disabled = isCustom;
  hidden.value = isCustom ? '' : (choice ?? '');
}

function returnPicker(
  choice: ReturnChoice,
  value: string,
  label: string,
  language: Language,
) {
  const custom = choice === 'custom';
  return `<fieldset class="mm-return"><legend>${escape(label)}</legend><div class="mm-return-options" role="group" aria-label="${escape(label)}">${(['0', '2', '4', 'custom'] as const).map((v) => `<button type="button" data-return="${v}" aria-pressed="${choice === v}" class="${choice === v ? 'selected' : ''}">${v === 'custom' ? (language === 'ja' ? '手入力' : 'Custom') : `${v}%`}</button>`).join('')}</div><label${custom ? '' : ' hidden'}>${escape(language === 'ja' ? '税引後リターン（%）' : 'After-tax return (%)')}<input data-return-custom${custom ? ' name="returnPct"' : ''} type="number" inputmode="decimal" min="${MIN_FINANCE_RATE_PCT}" max="${MAX_FINANCE_RATE_PCT}" step="any" value="${escape(value)}"${custom ? '' : ' disabled'} aria-hidden="${!custom}"></label><input data-return-hidden type="hidden"${custom ? '' : ' name="returnPct"'} value="${custom ? '' : (choice ?? '')}"${custom ? ' disabled' : ''}></fieldset>`;
}

function debtFields(
  row: Draft['debts'][number],
  index: number,
  c: Copy,
  currency: string,
) {
  return `<fieldset class="mm-debt-row"><legend>${escape(c.debts)} ${index + 1}</legend><label>${escape(c.debtLabel)}<input name="debtLabel-${index}" type="text" maxlength="40" autocomplete="off" value="${escape(row.label)}"></label>${amountField(`debtPrincipal-${index}`, `${c.debtPrincipal} (${escape(currency)})`, row.principal)}<label>${escape(c.debtRate)}<input name="debtRate-${index}" type="number" inputmode="decimal" min="0" max="100" step="any" value="${escape(row.annualRatePct)}"></label><label>${escape(c.debtTerm)}<input name="debtTerm-${index}" type="number" inputmode="numeric" min="1" max="1440" step="1" value="${escape(row.remainingMonths)}"></label><button type="button" data-remove-debt="${index}" aria-label="${escape(c.remove)}">${escape(c.remove)}</button></fieldset>`;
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

import {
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
import { type Language } from './settings';
import type { Draft, DraftBand } from './phone-draft';
import { ageField } from './age-wheel';
export { ageField } from './age-wheel';
import './phone-finance-dialog.css';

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
): string {
  const input = (
    part: keyof BirthDateFields,
    label: string,
    maxLength: number,
    placeholder: string,
  ) =>
    `<label class="mm-birth-part"><span>${escape(label)}</span><input name="${birthDateFieldName(part)}" type="text" inputmode="numeric" autocomplete="off" maxlength="${maxLength}" value="${escape(fields[part])}" placeholder="${placeholder}" aria-describedby="birthDate-error"${invalidField === part ? ' aria-invalid="true"' : ''}></label>`;
  return `<fieldset class="mm-birth-date"><legend>${escape(c.birthDate)}</legend>${input('year', c.birthYear, 4, 'YYYY')}<span aria-hidden="true">/</span>${input('month', c.birthMonth, 2, 'MM')}<span aria-hidden="true">/</span>${input('day', c.birthDay, 2, 'DD')}</fieldset><span id="birthDate-error" class="mm-field-error" role="alert">${escape(error)}</span>${assumption ? `<p id="birthDate-note" class="mm-note">${escape(assumption)}</p>` : ''}`;
}

export function financeFormMarkup(
  draft: Draft,
  c: Copy,
  language: Language,
  returnChoice: ReturnChoice,
  financePreview: string,
  returnReview: boolean,
  open: Set<string>,
  status = '',
  busy = false,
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
    `<div class="mm-finance-detail-fields" data-key="finance-income">`,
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
    '</fieldset></div>',
  ].join('');
  const advancedDetails = [
    `<div class="mm-finance-detail-fields" data-key="finance-advanced">`,
    `<p class="mm-note">${language === 'ja' ? '選択した年齢から、年間支出と収入の両方が切り替わります。' : 'From the selected age, both annual spending and income change.'}</p>`,
    `<div class="mm-bands">${draft.bands.map((b, i) => bandFields(b, i, c, draft.currency, language)).join('')}</div>`,
    draft.bands.length === 0
      ? `<button type="button" class="mm-add">＋ ${escape(c.addBand)}</button>`
      : '',
    '</div>',
  ].join('');
  const debts = [
    `<div class="mm-finance-detail-fields mm-debts" data-key="debts">`,
    `<p class="mm-note">${escape(c.debtHint)}</p>`,
    `<div class="mm-debt-rows">${draft.debts.map((row, i) => debtFields(row, i, c, draft.currency)).join('')}</div>`,
    `<button type="button" class="mm-debt-add">＋ ${escape(c.debtAdd)}</button>`,
    '</div>',
  ].join('');
  const parentEvents = [
    `<div class="mm-finance-detail-fields mm-parent-events" data-key="parent-events">`,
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
    '</div>',
  ].join('');

  const basics = [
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
    `</div>`,
  ].join('');
  const assumptions = [
    `<div class="mm-finance-detail-fields" data-key="finance-assumptions">`,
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
    '</div>',
  ].join('');
  const spending = [
    `<div class="mm-finance-detail-fields" data-key="finance-spending">`,
    `<label class="mm-toggle"><input type="checkbox" name="splitEnabled" ${draft.splitEnabled ? 'checked' : ''}><span>${escape(c.spendingBreakdown)}</span></label>`,
    draft.splitEnabled
      ? [
          `<p class="mm-note">${escape(language === 'ja' ? '内訳の合計が年間支出として試算されます。無効にすると保存済みの年間支出に戻ります。' : 'The category sum is used as annual spending. Turning this off restores the saved annual amount.')}</p>`,
          spendingBreakdown,
        ].join('')
      : '',
    '</div>',
  ].join('');
  const initialDetail = open.has('finance-income')
    ? 'income'
    : open.has('finance-advanced')
      ? 'bands'
      : open.has('debts')
        ? 'debts'
        : open.has('parent-events')
          ? 'events'
          : null;
  const detailPages = [
    detailPage(
      'assumptions',
      language === 'ja' ? '前提' : 'Assumptions',
      assumptions,
      language,
      false,
    ),
    detailPage(
      'spending',
      language === 'ja' ? '支出' : 'Spending',
      spending,
      language,
      false,
    ),
    detailPage(
      'income',
      language === 'ja' ? '収入' : 'Income',
      incomeDetails,
      language,
      initialDetail === 'income',
    ),
    detailPage(
      'bands',
      language === 'ja' ? '年齢別の支出・収入' : 'Age based changes',
      advancedDetails,
      language,
      initialDetail === 'bands',
    ),
    detailPage('debts', c.debts, debts, language, initialDetail === 'debts'),
    detailPage(
      'events',
      language === 'ja' ? '大きな支出・相続' : 'Large expenses & inheritance',
      parentEvents,
      language,
      initialDetail === 'events',
    ),
  ].join('');
  const detailCategories = [
    [
      'assumptions',
      language === 'ja' ? '前提' : 'Assumptions',
      language === 'ja' ? '通貨・物価上昇率' : 'Currency · inflation',
    ],
    [
      'spending',
      language === 'ja' ? '支出' : 'Spending',
      language === 'ja' ? '支出の内訳' : 'Spending categories',
    ],
    [
      'income',
      language === 'ja' ? '収入' : 'Income',
      language === 'ja' ? '年金・その他' : 'Pension · other income',
    ],
    [
      'bands',
      language === 'ja' ? '年齢別の変化' : 'Age based changes',
      language === 'ja' ? '支出・収入' : 'Spending · income',
    ],
    ['debts', c.debts, language === 'ja' ? '返済予定' : 'Repayment plans'],
    [
      'events',
      language === 'ja' ? '大きな支出・相続' : 'Large expenses & inheritance',
      language === 'ja' ? '予定支出・相続' : 'Planned expenses · inheritance',
    ],
  ] as const;
  const details = [
    `<nav class="mm-finance-detail-index" data-finance-detail-index${initialDetail ? ' hidden' : ''} aria-label="${escape(language === 'ja' ? '詳細カテゴリー' : 'Detail categories')}">${detailCategories.map(([key, label, hint]) => `<button type="button" class="mm-finance-detail-choice" data-finance-detail="${key}"><span>${escape(label)}</span><small>${escape(hint)}</small></button>`).join('')}</nav>`,
    detailPages,
  ].join('');
  const tabLabels = [
    ['basic', language === 'ja' ? '基本' : 'Basics'],
    ['estimate', language === 'ja' ? '試算' : 'Estimate'],
    ['details', language === 'ja' ? '詳細' : 'Details'],
  ] as const;

  return `<dialog id="money" class="mm-finance-dialog" aria-labelledby="money-title" aria-describedby="money-status"><header class="mm-finance-dialog__header"><h2 id="money-title">${escape(c.money)}</h2><nav class="mm-finance-dialog__tabs" aria-label="${language === 'ja' ? '資産設定' : 'Finance settings'}" role="tablist">${tabLabels.map(([key, label], index) => `<button type="button" id="money-tab-${key}" role="tab" data-finance-tab="${key}" aria-controls="money-panel-${key}" aria-selected="${index === 0}" tabindex="${index === 0 ? '0' : '-1'}">${label}</button>`).join('')}</nav></header><div class="mm-finance-dialog__body" data-finance-scroll><section id="money-panel-basic" role="tabpanel" aria-labelledby="money-tab-basic" data-finance-panel="basic">${basics}</section><section id="money-panel-estimate" role="tabpanel" aria-labelledby="money-tab-estimate" data-finance-panel="estimate" hidden><div data-finance-preview>${financePreview}</div></section><section id="money-panel-details" role="tabpanel" aria-labelledby="money-tab-details" data-finance-panel="details" hidden><div class="mm-finance-details">${details}</div></section></div><footer class="mm-finance-dialog__footer"><p id="money-status" class="mm-finance-dialog__status" role="status" aria-live="polite">${escape(status)}</p><button type="submit" class="mm-save" ${busy ? 'disabled' : ''}>${escape(c.save)}</button><button type="button" data-finance-close autofocus>${language === 'ja' ? '閉じる' : 'Close'}</button></footer></dialog>`;
}

function detailPage(
  key: string,
  title: string,
  contents: string,
  language: Language,
  active: boolean,
): string {
  return `<section class="mm-finance-detail-page" data-finance-detail-page="${key}"${active ? '' : ' hidden'}><header class="mm-finance-detail-page__header"><button type="button" data-finance-detail-back>← ${language === 'ja' ? '戻る' : 'Back'}</button><h3>${escape(title)}</h3></header>${contents}</section>`;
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

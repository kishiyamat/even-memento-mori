import {
  calculateMetrics,
  DEFAULT_SPRING,
  DEFAULT_SUMMER,
  isBirthDate,
  isLifespan,
  isMonthDay,
  type Metrics,
  type MonthDay,
} from './calendar';
import {
  METRIC_KEYS,
  type Language,
  type MetricKey,
  type Settings,
} from './settings';
import './phone.css';

type Labels = {
  title: string;
  birth: string;
  lifespan: string;
  language: string;
  items: string;
  spring: string;
  summer: string;
  month: string;
  day: string;
  save: string;
  premise: string;
  definitions: string;
  invalid: string;
  failed: string;
  result: string;
  saved: string;
  dateHint: string;
  itemSummary: (count: number) => string;
  seasonSummary: (spring: MonthDay, summer: MonthDay) => string;
};
const labels: Record<Language, Labels> = {
  en: {
    title: 'Settings',
    birth: 'Date of birth',
    lifespan: 'Lifespan (years)',
    language: 'Language',
    items: 'Show on Even G2',
    spring: 'Spring begins',
    summer: 'Summer begins',
    month: 'Month',
    day: 'Day',
    save: 'Save settings',
    premise:
      'Your lifespan is an assumption for reflection, not a prediction of your date of death.',
    definitions:
      'Counts include today and exclude the assumed end date. Weekends count Saturdays. Spring and summer count once each year on the dates you choose. Christmas is December 25, birthdays use your birth month and day, and New Year is January 1. For seasons and birthdays, February 29 counts on February 28 in non-leap years.',
    invalid:
      'Check the date, lifespan, and season dates. Select at least one item.',
    failed:
      'Settings could not be saved. Your last saved settings are still in use. Please try again.',
    result: 'Current remaining time',
    saved: 'Settings saved.',
    dateHint: 'Choose a date',
    itemSummary: (count: number) => `${count} selected`,
    seasonSummary: (spring, summer) =>
      `Spring ${spring.month}/${spring.day} · Summer ${summer.month}/${summer.day}`,
  },
  ja: {
    title: '設定',
    birth: '生年月日',
    lifespan: '想定寿命（年）',
    language: '表示言語',
    items: 'G2の表示項目',
    spring: '春の基準日',
    summer: '夏の基準日',
    month: '月',
    day: '日',
    save: '設定を保存',
    premise: '想定寿命は計算上の仮定です。個人の死亡日は予測しません。',
    definitions:
      '回数は今日を含み、想定終了日を含みません。週末は土曜日を数えます。春と夏は選択した日を年1回数えます。クリスマスは12月25日、誕生日は生年月日の月日、年末年始は1月1日です。春・夏の基準日や誕生日が2月29日の場合、平年は2月28日に数えます。',
    invalid:
      '日付・想定寿命・季節の日付を確認し、項目を1つ以上選択してください。',
    failed:
      '設定を保存できませんでした。最後に保存した設定を使用中です。もう一度お試しください。',
    result: '現在の残り時間',
    saved: '設定を保存しました。',
    dateHint: '日付を選択',
    itemSummary: (count: number) => `${count}項目`,
    seasonSummary: (spring, summer) =>
      `春 ${spring.month}月${spring.day}日 ・ 夏 ${summer.month}月${summer.day}日`,
  },
};

const metricLabels: Record<Language, Record<MetricKey, string>> = {
  en: {
    days: 'Days',
    years: 'Years',
    months: 'Months',
    weeks: 'Weeks',
    elapsedPercent: 'Life elapsed (%)',
    weekends: 'Weekends',
    springs: 'Springs',
    summers: 'Summers',
    christmases: 'Christmases',
    birthdays: 'Birthdays',
    newYears: 'New Years',
  },
  ja: {
    days: '日',
    years: '年',
    months: 'か月',
    weeks: '週',
    elapsedPercent: '人生の経過率（%）',
    weekends: '週末',
    springs: '春',
    summers: '夏',
    christmases: 'クリスマス',
    birthdays: '誕生日',
    newYears: '年末年始',
  },
};

type Draft = {
  birthDate: string;
  lifespan: string;
  items: MetricKey[];
  spring: MonthDay;
  summer: MonthDay;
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
  const draft: Draft = options.settings
    ? {
        birthDate: options.settings.birthDate,
        lifespan: String(options.settings.lifespan),
        items: [...options.settings.items],
        spring: { ...options.settings.spring },
        summer: { ...options.settings.summer },
      }
    : {
        birthDate: '',
        lifespan: '',
        items: [...METRIC_KEYS],
        spring: { ...DEFAULT_SPRING },
        summer: { ...DEFAULT_SUMMER },
      };
  let saved = options.settings;
  let message = '';
  let busy = false;
  let results: HTMLElement;
  const openDisclosures = new Set<string>();

  function refreshResults(): void {
    const content = saved
      ? renderResults(saved, language, options.today())
      : '';
    if (results.innerHTML !== content) results.innerHTML = content;
  }

  function render(): void {
    const text = labels[language];
    document.documentElement.lang = language;
    const wasOpen = (key: string) => (openDisclosures.has(key) ? 'open' : '');
    root.innerHTML = `<main class="memento-phone"><header><h1>${text.title}</h1><label class="memento-language"><span class="visually-hidden">${text.language}</span><select name="language" aria-label="${text.language}" ${busy ? 'disabled' : ''}><option value="en" ${language === 'en' ? 'selected' : ''}>EN</option><option value="ja" ${language === 'ja' ? 'selected' : ''}>日本語</option></select></label></header>
      <form novalidate><div class="memento-primary"><label>${text.birth}<span class="memento-date-wrap"><input name="birthDate" type="date" value="${escapeHtml(draft.birthDate)}" aria-label="${text.birth}" required ${busy ? 'disabled' : ''}><span class="memento-date-hint" aria-hidden="true">${text.dateHint}</span></span></label>
      <label>${text.lifespan}<input name="lifespan" type="number" min="1" step="1" value="${escapeHtml(draft.lifespan)}" required ${busy ? 'disabled' : ''}></label></div>
      <p class="memento-premise">${text.premise}</p>
      <details class="memento-disclosure" data-disclosure="items" ${wasOpen('items')}><summary><span>${text.items}</span><span class="memento-summary-value">${text.itemSummary(draft.items.length)}</span></summary><div class="memento-item-grid">${METRIC_KEYS.map((key) => `<label class="memento-check"><input type="checkbox" name="items" value="${key}" ${draft.items.includes(key) ? 'checked' : ''} ${busy ? 'disabled' : ''}><span>${metricLabels[language][key]}</span></label>`).join('')}</div></details>
      <details class="memento-disclosure" data-disclosure="seasons" ${wasOpen('seasons')}><summary><span>${language === 'ja' ? '季節の基準日' : 'Season dates'}</span><span class="memento-summary-value">${text.seasonSummary(draft.spring, draft.summer)}</span></summary><div class="memento-season-grid">${seasonControl('spring', text.spring, draft.spring, language, busy)}${seasonControl('summer', text.summer, draft.summer, language, busy)}</div><p class="memento-definitions">${text.definitions}</p></details>
      <button type="submit" ${busy ? 'disabled' : ''}>${text.save}</button><p class="memento-status" role="status" aria-live="polite">${message}</p></form>
      <section class="memento-results" aria-live="polite"></section></main>`;
    results = root.querySelector<HTMLElement>('.memento-results')!;
    root
      .querySelectorAll<HTMLDetailsElement>('.memento-disclosure')
      .forEach((details) => {
        if (details.open) openDisclosures.add(details.dataset.disclosure ?? '');
        details.addEventListener('toggle', () => {
          const key = details.dataset.disclosure ?? '';
          if (details.open) openDisclosures.add(key);
          else openDisclosures.delete(key);
        });
      });
    root.querySelectorAll<HTMLInputElement>('input').forEach((input) =>
      input.addEventListener('input', () => {
        const form = root.querySelector('form')!;
        collect(form);
        const count = root.querySelector('.memento-summary-value');
        if (count) count.textContent = text.itemSummary(draft.items.length);
        const summaries = root.querySelectorAll<HTMLElement>(
          '.memento-summary-value',
        );
        if (summaries[1])
          summaries[1].textContent = text.seasonSummary(
            draft.spring,
            draft.summer,
          );
      }),
    );
    refreshResults();
    const form = root.querySelector('form')!;
    root
      .querySelector<HTMLSelectElement>('[name="language"]')!
      .addEventListener('change', (event) => {
        const focusedName = (document.activeElement as HTMLSelectElement | null)
          ?.name;
        collect(form);
        language = (event.currentTarget as HTMLSelectElement).value as Language;
        render();
        if (focusedName)
          root.querySelector<HTMLElement>(`[name="${focusedName}"]`)?.focus();
      });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void submit(form);
    });
  }

  function collect(form: HTMLFormElement): void {
    const data = new FormData(form);
    draft.birthDate = String(data.get('birthDate') ?? '');
    draft.lifespan = String(data.get('lifespan') ?? '');
    draft.items = data.getAll('items').map(String) as MetricKey[];
    draft.spring = {
      month: Number(data.get('springMonth')),
      day: Number(data.get('springDay')),
    };
    draft.summer = {
      month: Number(data.get('summerMonth')),
      day: Number(data.get('summerDay')),
    };
  }

  async function submit(form: HTMLFormElement): Promise<void> {
    collect(form);
    const lifespan = Number(draft.lifespan);
    const today = options.today();
    if (
      !isBirthDate(draft.birthDate, today) ||
      !isLifespan(draft.birthDate, lifespan) ||
      !draft.items.length ||
      !isMonthDay(draft.spring) ||
      !isMonthDay(draft.summer)
    ) {
      message = labels[language].invalid;
      const invalidField = !isBirthDate(draft.birthDate, today)
        ? 'birthDate'
        : !isLifespan(draft.birthDate, lifespan)
          ? 'lifespan'
          : !draft.items.length
            ? 'items'
            : !isMonthDay(draft.spring)
              ? 'springMonth'
              : 'summerMonth';
      const invalidSection =
        invalidField === 'items'
          ? 'items'
          : ['springMonth', 'summerMonth'].includes(invalidField)
            ? 'seasons'
            : '';
      render();
      if (invalidSection) {
        openDisclosures.add(invalidSection);
        root.querySelector<HTMLDetailsElement>(
          `[data-disclosure="${invalidSection}"]`,
        )!.open = true;
      }
      root.querySelector<HTMLInputElement>(`[name="${invalidField}"]`)?.focus();
      return;
    }
    const next: Settings = {
      ...draft,
      items: [...draft.items],
      spring: { ...draft.spring },
      summer: { ...draft.summer },
      lifespan,
      language,
    };
    busy = true;
    render();
    try {
      await options.save(next);
      saved = next;
      message = labels[language].saved;
    } catch {
      message = labels[language].failed;
    } finally {
      busy = false;
    }
    render();
  }

  render();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshResults();
  });
  window.addEventListener('pageshow', refreshResults);
}

function seasonControl(
  name: 'spring' | 'summer',
  label: string,
  value: MonthDay,
  language: Language,
  busy: boolean,
): string {
  const text = labels[language];
  return `<fieldset class="memento-season" ${busy ? 'disabled' : ''}><legend>${label}</legend><label>${text.month}<input name="${name}Month" type="number" min="1" max="12" value="${value.month}" required></label><label>${text.day}<input name="${name}Day" type="number" min="1" max="31" value="${value.day}" required></label></fieldset>`;
}

function renderResults(
  settings: Settings,
  language: Language,
  today: string,
): string {
  if (!isBirthDate(settings.birthDate, today)) return '';
  const result: Metrics = calculateMetrics({ ...settings, today });
  const labelsForLanguage = metricLabels[language];
  const locale = language === 'ja' ? 'ja-JP' : 'en-US';
  const integer = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `<h2>${labels[language].result}</h2><dl>${settings.items.map((key) => `<div><dt>${labelsForLanguage[key]}</dt><dd>${key === 'elapsedPercent' ? `${percent.format(result[key])}%` : integer.format(result[key])}</dd></div>`).join('')}</dl>`;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!,
  );
}

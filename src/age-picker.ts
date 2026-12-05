import { MAX_PROJECTION_AGE } from './finance';

export interface AgePickerOptions {
  label: string;
  value: string;
  referenceAge: number;
  language: 'ja' | 'en';
  optional: boolean;
  onAccept: (value: string) => void;
  trigger: HTMLButtonElement;
}

/** Opens the reusable age wheel inside the phone UI. */
export function openAgePicker(
  root: HTMLElement,
  options: AgePickerOptions,
): void {
  root.querySelector('.mm-age-picker')?.remove();

  const lang = options.language;
  const copy =
    lang === 'ja'
      ? {
          title: '年齢を選択',
          cancel: 'キャンセル',
          done: '決定',
          clear: 'クリア',
          years: '歳',
        }
      : {
          title: 'Choose age',
          cancel: 'Cancel',
          done: 'Done',
          clear: 'Clear',
          years: 'years old',
        };
  const parsed = Number(options.value);
  const selected =
    options.value.trim() !== '' && Number.isFinite(parsed)
      ? clamp(Math.round(parsed))
      : clamp(Math.round(options.referenceAge));

  const dialog = document.createElement('dialog');
  dialog.className = 'mm-age-picker';
  dialog.setAttribute('aria-labelledby', 'mm-age-picker-title');
  dialog.innerHTML = `<section class="mm-age-picker__sheet"><h2 id="mm-age-picker-title"></h2><div class="mm-age-picker__viewport"><div class="mm-age-picker__wheel" role="listbox" tabindex="0"></div></div><div class="mm-age-picker__actions"><button type="button" data-action="cancel"></button><span class="mm-age-picker__spacer"></span><button type="button" data-action="clear"></button><button type="button" data-action="done"></button></div></section>`;
  const heading = dialog.querySelector('h2')!;
  const wheel = dialog.querySelector<HTMLElement>('[role=listbox]')!;
  const cancel = dialog.querySelector<HTMLButtonElement>(
    '[data-action=cancel]',
  )!;
  const clear = dialog.querySelector<HTMLButtonElement>('[data-action=clear]')!;
  const done = dialog.querySelector<HTMLButtonElement>('[data-action=done]')!;
  heading.textContent = options.label || copy.title;
  wheel.setAttribute('aria-label', options.label || copy.title);
  cancel.textContent = copy.cancel;
  clear.textContent = copy.clear;
  done.textContent = copy.done;
  clear.hidden = !options.optional;
  const rows: HTMLElement[] = [];
  const rowHeightPx = 48;
  for (let age = 0; age <= MAX_PROJECTION_AGE; age += 1) {
    const row = document.createElement('div');
    row.className = 'mm-age-picker__option';
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', 'false');
    row.id = `mm-age-option-${age}`;
    row.dataset.age = String(age);
    row.textContent = `${age}${copy.years === '歳' ? copy.years : ` ${copy.years}`}`;
    wheel.append(row);
    rows.push(row);
  }

  let draft = selected;
  let selectedRow = rows[selected];
  selectedRow.setAttribute('aria-selected', 'true');
  let finished = false;
  const setDraft = (age: number) => {
    draft = clamp(age);
    if (selectedRow !== rows[draft]) {
      selectedRow.setAttribute('aria-selected', 'false');
      selectedRow = rows[draft];
      selectedRow.setAttribute('aria-selected', 'true');
    }
    wheel.setAttribute('aria-activedescendant', selectedRow.id);
    wheel.scrollTop = draft * rowHeightPx;
  };
  const finish = (accept?: string) => {
    if (finished) return;
    finished = true;
    dialog.close();
    dialog.remove();
    if (options.trigger.isConnected) options.trigger.focus();
    if (accept !== undefined) options.onAccept(accept);
  };
  wheel.addEventListener(
    'scroll',
    () => {
      const age = clamp(Math.round(wheel.scrollTop / rowHeightPx));
      if (age !== draft) {
        draft = age;
        selectedRow.setAttribute('aria-selected', 'false');
        selectedRow = rows[draft];
        selectedRow.setAttribute('aria-selected', 'true');
        wheel.setAttribute('aria-activedescendant', selectedRow.id);
      }
    },
    { passive: true },
  );
  rows.forEach((row) =>
    row.addEventListener('click', () => setDraft(Number(row.dataset.age))),
  );
  wheel.addEventListener('keydown', (event) => {
    let next: number | undefined;
    switch (event.key) {
      case 'ArrowDown':
        next = draft + 1;
        break;
      case 'ArrowUp':
        next = draft - 1;
        break;
      case 'PageDown':
        next = draft + 10;
        break;
      case 'PageUp':
        next = draft - 10;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = MAX_PROJECTION_AGE;
        break;
      case 'Enter':
        finish(String(draft));
        return;
      default:
        return;
    }
    event.preventDefault();
    setDraft(next);
  });
  cancel.addEventListener('click', () => finish());
  done.addEventListener('click', () => finish(String(draft)));
  clear.addEventListener('click', () => finish(''));
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    finish();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) finish();
  });
  root.append(dialog);
  dialog.showModal();
  setDraft(selected);
  wheel.focus({ preventScroll: true });
}

const clamp = (age: number) => Math.max(0, Math.min(MAX_PROJECTION_AGE, age));

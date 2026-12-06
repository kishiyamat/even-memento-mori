import { MAX_PROJECTION_AGE } from './finance';
import { escape } from './phone-summary';
import { DEFAULT_STARTING_AGE, type Language } from './settings';

const MIN_AGE = 0;
const MAX_AGE = MAX_PROJECTION_AGE;
const ROW_HEIGHT = 40;

function validAge(value: string): number | null {
  if (!value.trim()) return null;
  const age = Number(value);
  return Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE ? age : null;
}

function clampedAge(value: number): number {
  return Math.max(MIN_AGE, Math.min(MAX_AGE, Math.round(value)));
}

function labelForAge(age: number, language: Language): string {
  return language === 'ja' ? `${age}歳` : `${age} years old`;
}

/** Render an always-visible, native scroll-snap age wheel.
 *
 * Import age-wheel.css alongside this module. Call bindAgeWheels after placing
 * the markup in the document. An empty value stays unset until the user picks
 * a row; referenceAge only determines the initial visual position.
 */
export function ageField(
  name: string,
  label: string,
  value: string,
  optional: boolean,
  language: Language,
): string {
  const selectedAge = validAge(value);
  const visibleAge = selectedAge ?? DEFAULT_STARTING_AGE;
  const unset = language === 'ja' ? '未設定' : 'Not set';
  const clear = language === 'ja' ? '年齢を未設定にする' : 'Clear age';
  const instruction = language === 'ja' ? '上下にスワイプ' : 'Scroll to choose';
  const rows = Array.from(
    { length: MAX_AGE + 1 },
    (_, age) =>
      `<div class="mm-age-wheel__row" data-age-row="${age}" aria-hidden="true">${age}</div>`,
  ).join('');

  return `<div class="mm-age-field" data-age-wheel data-age-optional="${optional}">
    <span class="mm-age-wheel__heading"><span class="mm-age-wheel__label">${escape(label)}</span> <span class="mm-age-wheel__instruction">${instruction}</span></span>
    <input type="hidden" name="${escape(name)}" value="${selectedAge === null ? '' : selectedAge}" data-age-wheel-value>
    <output class="mm-age-value" data-age-value="${escape(name)}" aria-live="polite">${selectedAge === null ? unset : escape(labelForAge(selectedAge, language))}</output>
    <div class="mm-age-wheel__frame"><div class="mm-age-wheel__viewport" data-age-field="${escape(name)}" data-age-name="${escape(name)}" data-age-language="${language}" role="spinbutton" tabindex="0" aria-label="${escape(label)}" aria-valuemin="${MIN_AGE}" aria-valuemax="${MAX_AGE}" aria-valuenow="${visibleAge}" aria-valuetext="${escape(labelForAge(visibleAge, language))}" aria-orientation="vertical">
      <div class="mm-age-wheel__spacer" aria-hidden="true"></div>${rows}<div class="mm-age-wheel__spacer" aria-hidden="true"></div>
    </div></div>
    ${optional ? `<button type="button" class="mm-age-wheel__clear" data-age-clear="${escape(name)}">${escape(clear)}</button>` : ''}
  </div>`;
}

type WheelState = {
  scroller: HTMLElement;
  hidden: HTMLInputElement;
  output: HTMLOutputElement;
  language: Language;
  optional: boolean;
  position: number;
  referenceAge: number;
  trackingGesture: boolean;
  timer?: number;
  frame?: number;
};

const states = new WeakMap<HTMLElement, WheelState>();

function rowHeight(state: WheelState): number {
  const row = state.scroller.querySelector<HTMLElement>('[data-age-row]');
  return row?.getBoundingClientRect().height || ROW_HEIGHT;
}

function renderPosition(state: WheelState, age: number): void {
  state.trackingGesture = false;
  if (state.frame !== undefined) {
    cancelAnimationFrame(state.frame);
    state.frame = undefined;
  }
  state.position = clampedAge(age);
  if (state.timer !== undefined) {
    window.clearTimeout(state.timer);
    state.timer = undefined;
  }
  const row = state.scroller.querySelector<HTMLElement>(
    `[data-age-row="${state.position}"]`,
  );
  state.scroller.setAttribute('aria-valuenow', String(state.position));
  state.scroller.setAttribute(
    'aria-valuetext',
    labelForAge(state.position, state.language),
  );
  state.scroller
    .querySelectorAll('[data-age-row].is-centered')
    .forEach((item) => {
      item.classList.remove('is-centered');
    });
  row?.classList.add('is-centered');
  state.scroller.scrollTop = state.position * rowHeight(state);
}

function centerVisibleRow(state: WheelState): void {
  const age = clampedAge(
    Math.round(state.scroller.scrollTop / rowHeight(state)),
  );
  if (state.frame !== undefined) cancelAnimationFrame(state.frame);
  state.frame = requestAnimationFrame(() => {
    state.frame = undefined;
    state.position = age;
    state.scroller.setAttribute('aria-valuenow', String(age));
    state.scroller.setAttribute(
      'aria-valuetext',
      labelForAge(age, state.language),
    );
    state.scroller
      .querySelectorAll('[data-age-row].is-centered')
      .forEach((item) => {
        item.classList.remove('is-centered');
      });
    state.scroller
      .querySelector(`[data-age-row="${age}"]`)
      ?.classList.add('is-centered');
  });
}

function commit(state: WheelState, age: number): void {
  const value = String(clampedAge(age));
  renderPosition(state, Number(value));
  if (state.hidden.value === value) return;
  state.hidden.value = value;
  state.output.textContent = labelForAge(Number(value), state.language);
  state.hidden.dispatchEvent(new Event('input', { bubbles: true }));
  state.hidden.dispatchEvent(new Event('change', { bubbles: true }));
}

function wheelFrom(element: HTMLElement): HTMLElement | null {
  if (element.matches('[data-age-wheel]')) return element;
  return element.closest<HTMLElement>('[data-age-wheel]');
}

/**
 * Bind every age wheel below root. A user selection updates the named hidden
 * input at scroll settle (about 140ms after scrolling stops), or immediately
 * for keyboard and Clear actions, then dispatches one bubbling input and one
 * bubbling change event. Returns an idempotent listener/observer cleanup.
 */
export function bindAgeWheels(
  root: ParentNode,
  referenceAge: number,
): () => void {
  const wheels = Array.from(
    root.querySelectorAll<HTMLElement>('[data-age-wheel]'),
  );
  const cleanups: Array<() => void> = [];

  for (const wheel of wheels) {
    const scroller = wheel.querySelector<HTMLElement>('[data-age-field]');
    const hidden = wheel.querySelector<HTMLInputElement>(
      '[data-age-wheel-value]',
    );
    const output = wheel.querySelector<HTMLOutputElement>('[data-age-value]');
    if (!scroller || !hidden || !output) continue;
    const language: Language =
      scroller.dataset.ageLanguage === 'ja' ? 'ja' : 'en';
    const state: WheelState = {
      scroller,
      hidden,
      output,
      language,
      optional: wheel.dataset.ageOptional === 'true',
      position: validAge(hidden.value) ?? clampedAge(referenceAge),
      referenceAge: clampedAge(referenceAge),
      trackingGesture: false,
    };
    states.set(wheel, state);
    states.set(scroller, state);
    renderPosition(state, state.position);

    const beginGesture = () => {
      state.trackingGesture = true;
    };
    const onScroll = () => {
      if (!state.trackingGesture) return;
      centerVisibleRow(state);
      if (state.timer !== undefined) window.clearTimeout(state.timer);
      state.timer = window.setTimeout(() => {
        state.timer = undefined;
        commit(
          state,
          clampedAge(Math.round(scroller.scrollTop / rowHeight(state))),
        );
      }, 140);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      let next: number | null = null;
      if (event.key === 'ArrowUp' || event.key === 'ArrowLeft')
        next = state.position - 1;
      else if (event.key === 'ArrowDown' || event.key === 'ArrowRight')
        next = state.position + 1;
      else if (event.key === 'Home') next = MIN_AGE;
      else if (event.key === 'End') next = MAX_AGE;
      if (next === null) return;
      event.preventDefault();
      commit(state, next);
    };
    const onClear = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.matches('[data-age-clear]'))
        return;
      if (!state.optional || hidden.value === '') return;
      hidden.value = '';
      output.textContent = language === 'ja' ? '未設定' : 'Not set';
      renderPosition(state, state.referenceAge);
      hidden.dispatchEvent(new Event('input', { bubbles: true }));
      hidden.dispatchEvent(new Event('change', { bubbles: true }));
    };
    scroller.addEventListener('pointerdown', beginGesture, { passive: true });
    scroller.addEventListener('touchstart', beginGesture, { passive: true });
    scroller.addEventListener('wheel', beginGesture, { passive: true });
    scroller.addEventListener('scroll', onScroll, { passive: true });
    scroller.addEventListener('keydown', onKeyDown);
    wheel.addEventListener('click', onClear);
    cleanups.push(() => {
      scroller.removeEventListener('pointerdown', beginGesture);
      scroller.removeEventListener('touchstart', beginGesture);
      scroller.removeEventListener('wheel', beginGesture);
      scroller.removeEventListener('scroll', onScroll);
      scroller.removeEventListener('keydown', onKeyDown);
      wheel.removeEventListener('click', onClear);
      if (state.timer !== undefined) window.clearTimeout(state.timer);
      if (state.frame !== undefined) cancelAnimationFrame(state.frame);
      states.delete(wheel);
      states.delete(scroller);
    });
  }

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const wheel = wheelFrom(entry.target as HTMLElement);
        if (!wheel) continue;
        const state = states.get(wheel);
        if (
          !state ||
          entry.contentRect.width === 0 ||
          entry.contentRect.height === 0
        )
          continue;
        renderPosition(state, state.position);
      }
    });
    wheels.forEach((wheel) => {
      const scroller = wheel.querySelector<HTMLElement>('[data-age-field]');
      if (scroller) observer.observe(scroller);
    });
    cleanups.push(() => observer.disconnect());
  }

  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    cleanups.forEach((cleanup) => cleanup());
  };
}

/** Set the hidden value and display silently, repositioning without events. */
export function setAgeWheelValue(wheel: HTMLElement, value: string): void {
  const state = states.get(wheel);
  if (!state) return;
  const age = validAge(value);
  if (age !== null) state.referenceAge = age;
  state.hidden.value = age === null ? '' : String(age);
  state.output.textContent =
    age === null
      ? state.language === 'ja'
        ? '未設定'
        : 'Not set'
      : labelForAge(age, state.language);
  renderPosition(state, age ?? state.referenceAge);
}

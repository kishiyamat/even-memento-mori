import type { Copy } from './phone-copy';
import type { Language } from './settings';
import './phone-finance-dialog.css';
import './phone-settings-dialog.css';

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]!,
  );

/** Generic settings dialog shell; the parent owns the supplied section markup and handlers. */
export function settingsDialogMarkup(
  c: Copy,
  language: Language,
  profileMarkup: string,
  peopleMarkup: string,
  workMarkup: string,
  status: string,
  busy: boolean,
): string {
  const tabs = [
    ['profile', c.profile],
    ['people', c.people],
    ['time', c.work],
  ] as const;

  return `<dialog id="settings" class="mm-finance-dialog" lang="${language}" aria-label="${escape(c.settings)}" aria-describedby="settings-status"><header class="mm-finance-dialog__header"><h2>${escape(c.settings)}</h2><nav class="mm-finance-dialog__tabs" aria-label="${escape(c.settings)}" role="tablist">${tabs
    .map(
      ([key, label], index) =>
        `<button type="button" id="settings-tab-${key}" role="tab" data-settings-tab="${key}" aria-controls="settings-panel-${key}" aria-selected="${index === 0}" tabindex="${index === 0 ? '0' : '-1'}">${escape(label)}</button>`,
    )
    .join(
      '',
    )}</nav></header><div class="mm-finance-dialog__body" data-settings-scroll><section id="settings-panel-profile" role="tabpanel" aria-labelledby="settings-tab-profile" data-settings-panel="profile">${profileMarkup}</section><section id="settings-panel-people" role="tabpanel" aria-labelledby="settings-tab-people" data-settings-panel="people" hidden>${peopleMarkup}</section><section id="settings-panel-time" role="tabpanel" aria-labelledby="settings-tab-time" data-settings-panel="time" hidden>${workMarkup}</section></div><footer class="mm-finance-dialog__footer"><p id="settings-status" class="mm-finance-dialog__status" role="status" aria-live="polite">${escape(status)}</p><button type="submit" class="mm-save" ${busy ? 'disabled' : ''}>${escape(c.save)}</button><button type="button" class="mm-finance-dialog__close" data-settings-close autofocus>${escape(c.close)}</button></footer></dialog>`;
}

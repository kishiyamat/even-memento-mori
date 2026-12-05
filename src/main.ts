import { connectBridge } from './bridge';
import { localDate } from './calendar';
import { createGlasses } from './glasses';
import { mountPhone } from './phone';
import { defaultLanguage, loadSettings, saveSettings } from './settings';
import type { Settings } from './settings';
import { trackVisualViewport } from './viewport';

trackVisualViewport();

const messages = {
  en: {
    loading: 'Connecting to Even Hub…',
    connection: 'Open Memento Mori in Even Hub to continue.',
    restore: 'Settings could not be loaded. Reopen Memento Mori to try again.',
    display:
      'The glasses display could not be updated. Reopen Memento Mori to reconnect.',
  },
  ja: {
    loading: 'Even Hubに接続しています…',
    connection: 'Even HubからMemento Moriを開いてください。',
    restore: '設定を読み込めませんでした。アプリを開き直してください。',
    display:
      'グラスの表示を更新できませんでした。アプリを開き直して再接続してください。',
  },
};

const app = document.querySelector<HTMLElement>('#app')!;
const status = document.querySelector<HTMLElement>('#device-status')!;
const initialLanguage = defaultLanguage(navigator.language);
let settings: Settings | null = null;

function language() {
  return settings?.language ?? initialLanguage;
}

function showStatus(message: 'connection' | 'restore' | 'display') {
  status.textContent = messages[language()][message];
  status.hidden = false;
}

async function start() {
  document.documentElement.lang = initialLanguage;
  app.textContent = messages[initialLanguage].loading;

  let bridge: Awaited<ReturnType<typeof connectBridge>>;
  try {
    bridge = await connectBridge();
  } catch {
    showStatus('connection');
    return;
  }

  try {
    settings = await loadSettings(bridge, localDate());
  } catch {
    showStatus('restore');
    return;
  }

  let glasses: Awaited<ReturnType<typeof createGlasses>> | undefined;
  try {
    glasses = await createGlasses(bridge, {
      getSettings: () => settings,
      getLanguage: language,
      today: localDate,
    });
  } catch {
    showStatus('display');
  }

  mountPhone(app, {
    settings,
    language: language(),
    today: localDate,
    async save(next) {
      await saveSettings(bridge, next);
      settings = next;

      if (!glasses) {
        showStatus('display');
        return;
      }
      void glasses.refresh().then(
        () => {
          status.hidden = true;
        },
        () => {
          showStatus('display');
        },
      );
    },
  });
}

try {
  await start();
} finally {
  app.removeAttribute('aria-busy');
  if (app.textContent === messages[initialLanguage].loading)
    app.textContent = '';
}

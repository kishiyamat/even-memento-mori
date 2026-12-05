import {
  CreateStartUpPageContainer,
  OsEventTypeList,
  TextContainerProperty,
  TextContainerUpgrade,
  RebuildPageContainer,
  StartUpPageCreateResult,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk';
import { calculateMetrics, type Metrics } from './calendar';
import {
  METRIC_KEYS,
  type Language,
  type MetricKey,
  type Settings,
} from './settings';

type GlassesOptions = {
  getSettings: () => Settings | null;
  getLanguage: () => Language;
  today: () => string;
};

type View = { title: string; rows: Array<[MetricKey, number]> };

const names: Record<Language, Record<MetricKey, string>> = {
  en: {
    days: 'Days left',
    years: 'Years',
    months: 'Months',
    weeks: 'Weeks',
    elapsedPercent: 'Life elapsed',
    weekends: 'Weekends',
    springs: 'Springs',
    summers: 'Summers',
    christmases: 'Christmases',
    birthdays: 'Birthdays',
    newYears: 'New Year days',
  },
  ja: {
    days: '残り日数',
    years: '年',
    months: 'か月',
    weeks: '週',
    elapsedPercent: '経過率',
    weekends: '週末',
    springs: '春',
    summers: '夏',
    christmases: 'クリスマス',
    birthdays: '誕生日',
    newYears: '年始',
  },
};

const messages = {
  en: {
    title: 'MEMENTO MORI',
    setup: 'Set your dates\nin the phone app',
    note: 'A personal estimate,\nnot a prediction',
  },
  ja: {
    title: 'MEMENTO MORI',
    setup: 'スマートフォンで\n設定してください',
    note: '計算上の目安です\n死亡日の予測ではありません',
  },
} as const;

function makeViews(
  settings: Settings,
  metrics: Metrics,
  language: Language,
): View[] {
  const keys = METRIC_KEYS.filter((key) => settings.items.includes(key));
  const main = keys.filter((key) =>
    ['days', 'years', 'months', 'weeks', 'elapsedPercent'].includes(key),
  );
  const events = keys.filter((key) => !main.includes(key));
  const views: View[] = [];
  if (main.includes('days'))
    views.push({
      title: messages[language].title,
      rows: [['days', metrics.days]],
    });
  const remaining = main.filter((key) => key !== 'days');
  for (let index = 0; index < remaining.length; index += 3) {
    views.push({
      title: language === 'ja' ? '残り時間' : 'Time remaining',
      rows: remaining.slice(index, index + 3).map((key) => [key, metrics[key]]),
    });
  }
  for (let index = 0; index < events.length; index += 3) {
    views.push({
      title: language === 'ja' ? 'これからの経験' : 'Experiences ahead',
      rows: events.slice(index, index + 3).map((key) => [key, metrics[key]]),
    });
  }
  if (!views.length) views.push({ title: messages[language].title, rows: [] });
  return views;
}

export async function createGlasses(
  bridge: EvenAppBridge,
  options: GlassesOptions,
): Promise<{ refresh: () => Promise<void> }> {
  let views: View[] = [];
  let page = 0;
  let pendingNavigation = 0;
  let sequence = Promise.resolve();
  let lastContent: string | undefined;
  const language = () =>
    options.getSettings()?.language ?? options.getLanguage();

  const render = async () => {
    const lang = language();
    const settings = options.getSettings();
    const navigation = pendingNavigation;
    const currentViews = settings
      ? (() => {
          const metrics = calculateMetrics({
            birthDate: settings.birthDate,
            lifespan: settings.lifespan,
            spring: settings.spring,
            summer: settings.summer,
            today: options.today(),
          });
          return makeViews(settings, metrics, lang);
        })()
      : [];
    const nextViews = currentViews.length ? currentViews : views;
    const nextPage = currentViews.length
      ? (Math.min(page, currentViews.length - 1) +
          (navigation % currentViews.length) +
          currentViews.length) %
        currentViews.length
      : 0;
    const text = settings
      ? (() => {
          const current = nextViews[nextPage];
          const rows = current.rows
            .map(
              ([key, value]) =>
                `${names[lang][key]}  ${key === 'elapsedPercent' ? `${value.toFixed(1)}%` : value.toLocaleString(lang)}`,
            )
            .join('\n');
          return `${current.title}\n\n${rows}\n\n${messages[lang].note}`;
        })()
      : `${messages[lang].title}\n${messages[lang].setup}`;
    if (text === lastContent) {
      views = nextViews;
      page = nextPage;
      pendingNavigation -= navigation;
      return;
    }
    const textObject = [
      new TextContainerProperty({
        xPosition: 0,
        yPosition: 0,
        width: 576,
        height: 288,
        borderWidth: 0,
        borderColor: 0,
        paddingLength: 8,
        containerID: 1,
        containerName: 'memento',
        content: text,
        isEventCapture: 1,
      }),
    ];
    if (started) {
      const upgraded = await bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 1,
          containerName: 'memento',
          content: text,
        }),
      );
      if (!upgraded) {
        const rebuilt = await bridge.rebuildPageContainer(
          new RebuildPageContainer({ containerTotalNum: 1, textObject }),
        );
        if (!rebuilt) throw new Error('Glasses text update failed');
      }
    } else {
      const result = await bridge.createStartUpPageContainer(
        new CreateStartUpPageContainer({ containerTotalNum: 1, textObject }),
      );
      if (result !== StartUpPageCreateResult.success)
        throw new Error(`Glasses startup failed (${result})`);
      started = true;
    }
    lastContent = text;
    views = nextViews;
    page = nextPage;
    pendingNavigation -= navigation;
  };
  let started = false;
  const enqueue = () => {
    const pending = sequence.then(render);
    sequence = pending.then(
      () => undefined,
      () => undefined,
    );
    return pending;
  };
  await enqueue();

  bridge.onEvenHubEvent((event: EvenHubEvent) => {
    try {
      const eventType = event.sysEvent?.eventType ?? event.textEvent?.eventType;
      if (eventType === OsEventTypeList.DOUBLE_CLICK_EVENT) {
        void bridge.shutDownPageContainer(1).catch(() => undefined);
      } else if (
        eventType === OsEventTypeList.SCROLL_TOP_EVENT ||
        eventType === OsEventTypeList.SCROLL_BOTTOM_EVENT
      ) {
        if (views.length > 1)
          pendingNavigation +=
            eventType === OsEventTypeList.SCROLL_BOTTOM_EVENT ? 1 : -1;
        void enqueue().catch(() => undefined);
      } else if (eventType === OsEventTypeList.FOREGROUND_ENTER_EVENT)
        void enqueue().catch(() => undefined);
    } catch {
      // Native event callbacks must not leak synchronous errors into the SDK.
    }
  });
  return { refresh: enqueue };
}

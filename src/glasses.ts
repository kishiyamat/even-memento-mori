import {
  CreateStartUpPageContainer,
  OsEventTypeList,
  RebuildPageContainer,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk';
import { calculateProjection, LIFE_EXPECTANCY } from './projection';
import { compactCurrency, formatCurrency } from './currency';
import { getPeopleFrequency, type Language, type Settings } from './settings';

type GlassesOptions = {
  getSettings: () => Settings | null;
  getLanguage: () => Language;
  today: () => string;
};

type Page = { title: string; value: string };

const copy = {
  en: {
    setupTitle: 'MEMENTO MORI',
    setup: 'Set up your profile\nin the phone app',
    people: 'LOVED ONES',
    work: 'WORK',
    money: 'MONEY',
    hours: 'hours',
    benchmarkBalance: (currency: string) =>
      `Projected balance at ${LIFE_EXPECTANCY} • ${currency} today`,
    currentAssets: (currency: string) => `Current assets • ${currency} today`,
    periodEnded: 'Projection period ended',
    configure: 'Set up in phone app',
    weeksTogether: 'weeks together',
    range: (low: string, high: string) => `${low}–${high}`,
    relationships: {
      parent: 'Parent',
      child: 'Child',
      partner: 'Partner',
      friend: 'Friend',
      family: 'Family',
      colleague: 'Colleague',
      other: 'Loved one',
    },
  },
  ja: {
    setupTitle: 'MEMENTO MORI',
    setup: 'スマートフォンで\n設定してください',
    people: '大切な人',
    work: '仕事',
    money: 'お金',
    hours: '時間',
    benchmarkBalance: (currency: string) =>
      `${LIFE_EXPECTANCY}歳時点の試算残高・${currency}（現在価値）`,
    currentAssets: (currency: string) => `現在の資産・${currency}`,
    periodEnded: '試算期間終了',
    configure: 'スマートフォンで設定',
    weeksTogether: '一緒に過ごせる週',
    range: (low: string, high: string) => `${low}〜${high}`,
    relationships: {
      parent: '親',
      child: '子ども',
      partner: 'パートナー',
      friend: '友人',
      family: '家族',
      colleague: '同僚',
      other: '大切な人',
    },
  },
} as const;

function formatNumber(value: number, language: Language): string {
  return Math.round(value).toLocaleString(language);
}

function makePages(
  settings: Settings,
  today: string,
  language: Language,
): Page[] {
  const text = copy[language];
  const currency = settings.currency ?? 'JPY';
  let projection;
  try {
    projection = calculateProjection(settings, today);
  } catch {
    return [{ title: text.setupTitle, value: text.setup }];
  }

  const pages: Page[] = [];
  const peopleFrequency = getPeopleFrequency(settings);
  if (projection.lovedOnes.length === 0) {
    pages.push({
      title: text.people,
      value:
        projection.peopleWeeks === null
          ? text.configure
          : projection.remainingDays === 0 &&
              peopleFrequency !== null &&
              peopleFrequency !== 'none'
            ? text.periodEnded
            : `${formatNumber(projection.peopleWeeks, language)}\n${language === 'ja' ? '週' : 'weeks together'}`,
    });
  } else {
    for (const person of projection.lovedOnes) {
      const relationship = text.relationships[person.relationship];
      let value: string = text.configure;
      if (person.weeks !== null) {
        value = `${formatNumber(person.weeks, language)}\n${text.weeksTogether}`;
        if (
          person.lowWeeks !== null &&
          person.highWeeks !== null &&
          person.lowWeeks !== person.highWeeks
        ) {
          value += `\n${text.range(
            formatNumber(person.lowWeeks, language),
            formatNumber(person.highWeeks, language),
          )}`;
        }
      }
      pages.push({ title: `${person.initials} · ${relationship}`, value });
    }
  }
  pages.push({
    title: text.work,
    value:
      projection.workHours === null
        ? text.configure
        : projection.remainingDays === 0 &&
            settings.workHoursPerWeek !== 0 &&
            settings.workEndAge !== null &&
            settings.workEndAge > projection.currentAge
          ? text.periodEnded
          : `${formatNumber(projection.workHours, language)}\n${text.hours}`,
  });

  if (projection.finance === null) {
    pages.push({ title: text.money, value: text.configure });
  } else {
    const isAtOrPastBenchmark = projection.remainingDays === 0;
    const balance = isAtOrPastBenchmark
      ? (projection.finance.points[0]?.balance ?? projection.finance.endBalance)
      : projection.finance.endBalance;
    const amount =
      Math.abs(balance) >= 1_000_000_000
        ? compactCurrency(balance, language)
        : formatCurrency(balance, language, currency);
    const label = isAtOrPastBenchmark
      ? text.currentAssets(currency)
      : text.benchmarkBalance(currency);
    pages.push({ title: text.money, value: `${label}\n${amount}` });
  }
  return pages;
}

function pageText(page: Page): string {
  return `${page.title}\n\n${page.value}`;
}

export async function createGlasses(
  bridge: EvenAppBridge,
  options: GlassesOptions,
): Promise<{ refresh: () => Promise<void> }> {
  let pages: Page[] = [];
  let displayedPage = 0;
  let pendingNavigation = 0;
  let sequence = Promise.resolve();
  let lastContent: string | undefined;
  let started = false;

  const render = async () => {
    const settings = options.getSettings();
    const language = settings?.language ?? options.getLanguage();
    const nextPages = settings
      ? makePages(settings, options.today(), language)
      : [{ title: copy[language].setupTitle, value: copy[language].setup }];
    const navigation = pendingNavigation;
    const pageIndex =
      settings === null
        ? 0
        : (displayedPage + (navigation % nextPages.length) + nextPages.length) %
          nextPages.length;
    const text = pageText(nextPages[pageIndex]);

    if (text !== lastContent) {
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
    }

    pages = nextPages;
    displayedPage = pageIndex;
    pendingNavigation -= navigation;
  };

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
        if (options.getSettings() && pages.length > 1)
          pendingNavigation +=
            eventType === OsEventTypeList.SCROLL_BOTTOM_EVENT ? 1 : -1;
        void enqueue().catch(() => undefined);
      } else if (eventType === OsEventTypeList.FOREGROUND_ENTER_EVENT) {
        void enqueue().catch(() => undefined);
      }
    } catch {
      // Native event callbacks must not leak synchronous errors into the SDK.
    }
  });

  return { refresh: enqueue };
}

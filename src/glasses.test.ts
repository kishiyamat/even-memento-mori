import {
  OsEventTypeList,
  Sys_ItemEvent,
  Text_ItemEvent,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk';
import { describe, expect, it, vi } from 'vitest';
import { createGlasses } from './glasses';
import type { Settings } from './settings';

function bridgeFixture() {
  let listener: ((event: EvenHubEvent) => void) | undefined;
  const bridge = {
    createStartUpPageContainer: vi.fn(async () => 0),
    rebuildPageContainer: vi.fn(async () => true),
    textContainerUpgrade: vi.fn(async () => true),
    shutDownPageContainer: vi.fn(async () => true),
    onEvenHubEvent: vi.fn((callback: (event: EvenHubEvent) => void) => {
      listener = callback;
      return () => undefined;
    }),
  } as unknown as EvenAppBridge;
  return { bridge, emit: (event: EvenHubEvent) => listener?.(event) };
}

function profile(overrides: Partial<Settings> = {}): Settings {
  return {
    birthDate: '1990-05-12',
    language: 'en',
    peopleHoursPerWeek: 10,
    workHoursPerWeek: 40,
    workEndAge: 65,
    finance: {
      assets: 1_234_567,
      annualReturnPct: 0,
      inflationPct: 0,
      bands: [{ fromAge: 30, annualInflow: 0, annualOutflow: 0 }],
    },
    ...overrides,
  };
}

function startupText(bridge: EvenAppBridge): string {
  return (
    vi.mocked(bridge.createStartUpPageContainer).mock.calls[0][0]
      .textObject?.[0].content ?? ''
  );
}

function latestText(bridge: EvenAppBridge): string {
  const upgrades = vi.mocked(bridge.textContainerUpgrade).mock.calls;
  return upgrades[upgrades.length - 1][0].content ?? '';
}

describe('createGlasses', () => {
  it('shows the unconfigured people page and project horizons with R1 navigation', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => profile(),
      getLanguage: () => 'ja',
      today: () => '2026-12-05',
    });

    expect(startupText(bridge)).toContain('LOVED ONES');
    expect(startupText(bridge)).toContain('Set up in phone app');
    expect(startupText(bridge)).not.toContain('weeks together');
    expect(startupText(bridge)).not.toContain('1990');
    expect(
      vi.mocked(bridge.createStartUpPageContainer).mock.calls[0][0]
        .textObject?.[0].isEventCapture,
    ).toBe(1);

    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('WORK');
    expect(latestText(bridge)).toContain('1 year · 28 projects');
    expect(latestText(bridge)).toContain('5 years · 5 projects');
    expect(latestText(bridge)).toContain('10 years · 2 projects');
    expect(latestText(bridge)).not.toContain('hours');

    emit({
      textEvent: new Text_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('MONEY');
    expect(latestText(bridge)).toContain('¥1,234,567');
    expect(latestText(bridge)).toContain('Projected balance at 84.13');
    expect(latestText(bridge)).toContain('JPY today');
  });

  it('shows one short localized page per registered loved one with R1 navigation', async () => {
    const people = [
      {
        initials: 'AM',
        relationship: 'parent',
        age: 62,
        ageDate: '2026-01-01',
        tripsPerYear: 0,
        mealsPerYear: 2,
      },
      {
        initials: 'KT',
        relationship: 'friend',
        age: 34,
        ageDate: '2026-01-01',
        tripsPerYear: 1,
        mealsPerYear: 0,
      },
      {
        initials: 'RJ',
        relationship: 'partner',
        age: 36,
        ageDate: '2026-01-01',
      },
    ] as const;

    for (const language of ['en', 'ja'] as const) {
      const { bridge, emit } = bridgeFixture();
      const refresh = await createGlasses(bridge, {
        getSettings: () => profile({ language, lovedOnes: [...people] }),
        getLanguage: () => language,
        today: () => '2026-12-05',
      });

      const first = startupText(bridge);
      expect(first).toContain('AM');
      expect(first).not.toContain('parent');
      expect(first).not.toContain('1990');
      expect(first).not.toContain('62');
      expect(first).toContain(language === 'en' ? 'Parent' : '親');
      expect(first).toContain(language === 'en' ? 'Trips 0' : '旅行 0回');
      expect(first).toContain(language === 'en' ? 'Meals ' : '食事 ');
      expect(first).not.toContain(language === 'en' ? 'Not set' : '未設定');
      expect(first).not.toContain(language === 'en' ? 'weeks' : '週');
      expect(first).not.toContain('Alex');

      for (const [initials, relationship] of [
        ['KT', language === 'en' ? 'Friend' : '友人'],
        ['RJ', language === 'en' ? 'Partner' : 'パートナー'],
        [
          language === 'en' ? 'WORK' : '仕事',
          language === 'en' ? '1 year · 28 projects' : '1年 28件',
        ],
        [
          language === 'en' ? 'MONEY' : 'お金',
          language === 'en' ? 'Projected balance' : '試算残高',
        ],
        ['AM', language === 'en' ? 'Parent' : '親'],
      ]) {
        emit({
          sysEvent: new Sys_ItemEvent({
            eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
          }),
        });
        await refresh.refresh();
        expect(latestText(bridge)).toContain(initials);
        expect(latestText(bridge)).toContain(relationship);
        if (initials === 'KT') {
          expect(latestText(bridge)).toContain(
            language === 'en' ? 'Meals 0' : '食事 0回',
          );
          expect(latestText(bridge)).toContain(
            language === 'en' ? 'Trips ' : '旅行 ',
          );
        } else if (initials === 'RJ') {
          expect(latestText(bridge)).toContain(
            language === 'en' ? 'Not set' : '未設定',
          );
        }
        expect(latestText(bridge)).not.toContain('Alex');
      }
    }
  });

  it('uses the configured project durations in scenario order', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => profile({ workProjectMonths: [6, 18, 48] }),
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });

    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    const lines = latestText(bridge).split('\n\n')[1].split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^6 months · \d+ projects$/);
    expect(lines[1]).toMatch(/^18 months · \d+ projects$/);
    expect(lines[2]).toMatch(/^4 years · \d+ projects$/);

    const japaneseFixture = bridgeFixture();
    const japaneseRefresh = await createGlasses(japaneseFixture.bridge, {
      getSettings: () =>
        profile({ language: 'ja', workProjectMonths: [6, 18, 48] }),
      getLanguage: () => 'ja',
      today: () => '2026-12-05',
    });
    japaneseFixture.emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await japaneseRefresh.refresh();
    const japaneseLines = latestText(japaneseFixture.bridge)
      .split('\n\n')[1]
      .split('\n');
    expect(japaneseLines[0]).toMatch(/^6か月 \d+件$/);
    expect(japaneseLines[1]).toMatch(/^18か月 \d+件$/);
    expect(japaneseLines[2]).toMatch(/^4年 \d+件$/);
  });

  it('paginates configured leisure counts at three lines per person page', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () =>
        profile({
          lovedOnes: [
            {
              initials: 'TX',
              relationship: 'friend',
              age: 30,
              ageDate: '2026-01-01',
              tripsPerYear: 0,
              leisurePerYear: {
                movies: 0,
                concerts: 1,
                outings: 2,
                sports: 3,
              },
            },
          ],
        }),
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });

    const firstPage = startupText(bridge);
    expect(firstPage).toContain('TX · Friend 1/2');
    expect(firstPage).toContain('Trips 0');
    expect(firstPage).toContain('Movies 0');
    expect(firstPage).toContain('Concerts ');
    expect(firstPage).not.toContain('Meals Not set');
    expect(firstPage.split('\n\n')[1].split('\n')).toHaveLength(3);

    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    const secondPage = latestText(bridge);
    expect(secondPage).toContain('TX · Friend 2/2');
    expect(secondPage).toContain('Outings ');
    expect(secondPage).toContain('Sports ');
    expect(secondPage.split('\n\n')[1].split('\n')).toHaveLength(2);

    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('WORK');
  });

  it('shows the selected currency consistently on the finance page', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => profile({ currency: 'EUR' }),
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('EUR today');
    expect(latestText(bridge)).toContain('€1,234,567');
  });

  it('localizes pages and requests the system exit confirmation', async () => {
    const { bridge, emit } = bridgeFixture();
    await createGlasses(bridge, {
      getSettings: () => profile({ language: 'ja' }),
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    expect(startupText(bridge)).toContain('大切な人');
    expect(startupText(bridge)).toContain('スマートフォンで設定');
    expect(startupText(bridge)).not.toContain('週');
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await Promise.resolve();
    expect(latestText(bridge)).toContain('1年');
    expect(latestText(bridge)).toContain('28件');
    expect(latestText(bridge)).not.toContain('時間');
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.DOUBLE_CLICK_EVENT,
      }),
    });
    expect(bridge.shutDownPageContainer).toHaveBeenCalledWith(1);
  });

  it('shows setup guidance without false zero values when no profile exists', async () => {
    const { bridge } = bridgeFixture();
    await createGlasses(bridge, {
      getSettings: () => null,
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    expect(startupText(bridge)).toContain('Set up your profile');
    expect(startupText(bridge)).not.toContain('0');
  });

  it('distinguishes unset project counts and finance from negative projected assets', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () =>
        profile({
          peopleHoursPerWeek: null,
          workHoursPerWeek: null,
          workEndAge: null,
          finance: null,
        }),
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('Set up in phone app');
    expect(latestText(bridge)).not.toContain('Not set');
    expect(latestText(bridge)).not.toContain('hours');

    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('Set up in phone app');

    const negative = profile({
      finance: {
        assets: 0,
        annualReturnPct: 0,
        inflationPct: 0,
        bands: [{ fromAge: 30, annualInflow: 0, annualOutflow: 2_000_000 }],
      },
    });
    const negativeFixture = bridgeFixture();
    const negativeRefresh = await createGlasses(negativeFixture.bridge, {
      getSettings: () => negative,
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    negativeFixture.emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await negativeRefresh.refresh();
    negativeFixture.emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await negativeRefresh.refresh();
    expect(latestText(negativeFixture.bridge)).toContain(
      'Projected balance at 84.13',
    );
    expect(latestText(negativeFixture.bridge)).not.toContain('Funds run short');
    expect(latestText(negativeFixture.bridge)).toContain('−¥');
  });

  it('handles a device date before birth without failing startup', async () => {
    const { bridge } = bridgeFixture();
    await expect(
      createGlasses(bridge, {
        getSettings: () => profile(),
        getLanguage: () => 'en',
        today: () => '1980-01-01',
      }),
    ).resolves.toBeDefined();
    expect(startupText(bridge)).toContain('Set up your profile');
  });

  it('shows current assets and ended time projections at or after benchmark age', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => profile({ birthDate: '1940-05-12' }),
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    expect(startupText(bridge)).toContain('Set up in phone app');
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('1 year · 0 projects');
    expect(latestText(bridge)).toContain('5 years · 0 projects');
    expect(latestText(bridge)).toContain('10 years · 0 projects');
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('Current assets • JPY today');
    expect(latestText(bridge)).toContain('¥1,234,567');
    expect(latestText(bridge)).not.toContain('At 84.13');
  });

  it('skips unchanged payloads and refreshes the projection on demand', async () => {
    const { bridge } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => profile(),
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    await refresh.refresh();
    expect(bridge.textContainerUpgrade).not.toHaveBeenCalled();
  });

  it('keeps navigation queued after a native update failure', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => profile(),
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    vi.mocked(bridge.textContainerUpgrade).mockResolvedValueOnce(false);
    vi.mocked(bridge.rebuildPageContainer).mockResolvedValueOnce(false);
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(latestText(bridge)).toContain('WORK');
  });
});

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

const settings: Settings = {
  birthDate: '1990-05-12',
  lifespan: 80,
  language: 'en',
  items: [
    'days',
    'years',
    'months',
    'weeks',
    'elapsedPercent',
    'weekends',
    'springs',
    'summers',
    'christmases',
    'birthdays',
    'newYears',
  ],
  spring: { month: 4, day: 1 },
  summer: { month: 7, day: 1 },
};

describe('createGlasses', () => {
  it('creates one event-capturing startup view and pages through experiences', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => settings,
      getLanguage: () => 'ja',
      today: () => '2026-12-05',
    });
    expect(bridge.createStartUpPageContainer).toHaveBeenCalledTimes(1);
    const startup = vi.mocked(bridge.createStartUpPageContainer).mock
      .calls[0][0];
    expect(startup.textObject?.[0].isEventCapture).toBe(1);
    expect(startup.textObject?.[0].content).toContain('Days left');
    for (let index = 0; index < 3; index += 1) {
      emit({
        sysEvent: new Sys_ItemEvent({
          eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
        }),
      });
      await refresh.refresh();
    }
    expect(bridge.textContainerUpgrade).toHaveBeenCalledTimes(3);
    expect(
      vi.mocked(bridge.textContainerUpgrade).mock.calls[2][0].content,
    ).toContain('Experiences ahead');
  });

  it('shows calm setup guidance and requests the system exit confirmation', async () => {
    const { bridge, emit } = bridgeFixture();
    await createGlasses(bridge, {
      getSettings: () => null,
      getLanguage: () => 'ja',
      today: () => '2026-12-05',
    });
    const startup = vi.mocked(bridge.createStartUpPageContainer).mock
      .calls[0][0];
    expect(startup.textObject?.[0].content).toContain('スマートフォンで');
    emit({
      sysEvent: new Sys_ItemEvent({
        eventType: OsEventTypeList.DOUBLE_CLICK_EVENT,
      }),
    });
    expect(bridge.shutDownPageContainer).toHaveBeenCalledWith(1);
  });

  it('refreshes current date and settings on demand', async () => {
    const { bridge } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => settings,
      getLanguage: () => 'en',
      today: () => '2026-12-05',
    });
    await refresh.refresh();
    expect(bridge.createStartUpPageContainer).toHaveBeenCalledTimes(1);
    expect(bridge.textContainerUpgrade).not.toHaveBeenCalled();
  });

  it('updates from text events and propagates refresh failures while keeping the queue usable', async () => {
    const { bridge, emit } = bridgeFixture();
    let today = '2026-12-05';
    const refresh = await createGlasses(bridge, {
      getSettings: () => settings,
      getLanguage: () => 'en',
      today: () => today,
    });
    today = '2026-12-06';
    vi.mocked(bridge.textContainerUpgrade).mockResolvedValueOnce(false);
    vi.mocked(bridge.rebuildPageContainer).mockResolvedValueOnce(false);
    await expect(refresh.refresh()).rejects.toThrow(
      'Glasses text update failed',
    );
    emit({
      textEvent: new Text_ItemEvent({
        eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT,
      }),
    });
    await refresh.refresh();
    expect(bridge.textContainerUpgrade).toHaveBeenCalledTimes(2);
  });

  it('retries a failed navigation from the last successfully displayed page', async () => {
    const { bridge, emit } = bridgeFixture();
    const refresh = await createGlasses(bridge, {
      getSettings: () => settings,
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
    const attemptedPages = vi
      .mocked(bridge.textContainerUpgrade)
      .mock.calls.map(([upgrade]) => upgrade.content);
    expect(attemptedPages).toHaveLength(2);
    expect(attemptedPages[0]).toContain('Time remaining');
    expect(attemptedPages[0]).toContain('Years');
    expect(attemptedPages[1]).toBe(attemptedPages[0]);
  });
});

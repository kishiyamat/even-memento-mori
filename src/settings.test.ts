import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SPRING, DEFAULT_SUMMER } from './calendar';
import {
  defaultLanguage,
  loadSettings,
  METRIC_KEYS,
  saveSettings,
  type Settings,
} from './settings';

const sample: Settings = {
  birthDate: '1990-02-28',
  lifespan: 90,
  language: 'en',
  items: [...METRIC_KEYS],
  spring: { ...DEFAULT_SPRING },
  summer: { ...DEFAULT_SUMMER },
};

describe('settings persistence', () => {
  it('saves and restores one versioned settings value', async () => {
    let stored = '';
    const storage = {
      setLocalStorage: vi.fn(async (_key: string, value: string) => {
        stored = value;
        return true;
      }),
      getLocalStorage: vi.fn(async () => stored),
    };
    await saveSettings(storage, sample);
    expect(JSON.parse(stored)).toMatchObject({ version: 1, settings: sample });
    await expect(loadSettings(storage, '2026-12-05')).resolves.toEqual(sample);
  });

  it('rejects malformed values and propagates read failures', async () => {
    const storage = { getLocalStorage: vi.fn(async () => '{bad') };
    await expect(loadSettings(storage, '2026-12-05')).resolves.toBeNull();
    const failed = {
      getLocalStorage: vi.fn(async () => {
        throw new Error('offline');
      }),
    };
    await expect(loadSettings(failed, '2026-12-05')).rejects.toThrow('offline');
  });

  it('applies season defaults to older records and rejects invalid settings', async () => {
    const old = { ...sample } as Record<string, unknown>;
    delete old.spring;
    delete old.summer;
    const storage = {
      getLocalStorage: vi.fn(async () =>
        JSON.stringify({ version: 1, settings: old }),
      ),
    };
    await expect(loadSettings(storage, '2026-12-05')).resolves.toMatchObject({
      spring: DEFAULT_SPRING,
      summer: DEFAULT_SUMMER,
    });
    await expect(
      saveSettings(
        { setLocalStorage: vi.fn(async () => true) },
        { ...sample, items: [] },
      ),
    ).rejects.toThrow();
    await expect(
      saveSettings({ setLocalStorage: vi.fn(async () => false) }, sample),
    ).rejects.toThrow('could not be saved');
  });
});

describe('default language', () => {
  it('selects Japanese for Japanese locales and English otherwise', () => {
    expect(defaultLanguage('ja-JP')).toBe('ja');
    expect(defaultLanguage('en-US')).toBe('en');
    expect(defaultLanguage('fr')).toBe('en');
  });
});

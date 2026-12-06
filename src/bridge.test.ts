import { describe, expect, it, vi } from 'vitest';
import { connectBridge } from './bridge';

vi.mock('@evenrealities/even_hub_sdk', () => ({
  waitForEvenAppBridge: vi.fn(async () => ({ connected: true })),
}));

describe('bridge startup smoke test', () => {
  it('resolves the SDK bridge connection', async () => {
    await expect(connectBridge()).resolves.toEqual({ connected: true });
  });
});

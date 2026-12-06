import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackVisualViewport } from './viewport';

class MockVisualViewport extends EventTarget {
  height = 800;
  offsetTop = 0;
  scale = 1;
}

function setup() {
  const viewport = new MockVisualViewport();
  const windowTarget = new EventTarget() as EventTarget & {
    innerHeight: number;
    visualViewport: MockVisualViewport;
  };
  windowTarget.innerHeight = 800;
  windowTarget.visualViewport = viewport;

  const documentTarget = new EventTarget() as EventTarget & {
    activeElement: Element | null;
    documentElement: { style: { setProperty: ReturnType<typeof vi.fn> } };
    visibilityState: DocumentVisibilityState;
  };
  documentTarget.activeElement = null;
  documentTarget.visibilityState = 'visible';
  documentTarget.documentElement = { style: { setProperty: vi.fn() } };

  vi.stubGlobal('window', windowTarget);
  vi.stubGlobal('document', documentTarget);
  return { document: documentTarget, viewport, window: windowTarget };
}

function appliedHeights(
  document: ReturnType<typeof setup>['document'],
): string[] {
  return document.documentElement.style.setProperty.mock.calls.map(
    ([, value]) => value as string,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('trackVisualViewport', () => {
  it('uses the full height delta even when WebKit pans the visual viewport', () => {
    const { document, viewport, window } = setup();
    trackVisualViewport();

    window.innerHeight = 800;
    viewport.height = 500;
    viewport.offsetTop = 120;
    viewport.dispatchEvent(new Event('resize'));

    expect(appliedHeights(document)).toEqual(['0px', '300px']);
  });

  it('tracks a shrinking keyboard buffer through dismissal', () => {
    const { document, viewport } = setup();
    trackVisualViewport();

    viewport.height = 500;
    viewport.dispatchEvent(new Event('resize'));
    expect(appliedHeights(document).at(-1)).toBe('300px');

    viewport.height = 620;
    viewport.dispatchEvent(new Event('resize'));
    expect(appliedHeights(document).at(-1)).toBe('180px');

    viewport.height = 800;
    viewport.dispatchEvent(new Event('resize'));
    expect(appliedHeights(document).at(-1)).toBe('0px');
  });

  it('does not add a buffer when layout viewport already resized or zoom is active', () => {
    const { document, viewport, window } = setup();
    trackVisualViewport();

    window.innerHeight = 500;
    viewport.height = 500;
    viewport.offsetTop = 100;
    viewport.dispatchEvent(new Event('resize'));
    expect(appliedHeights(document).at(-1)).toBe('0px');

    window.innerHeight = 800;
    viewport.height = 500;
    viewport.scale = 1.5;
    viewport.dispatchEvent(new Event('resize'));
    expect(appliedHeights(document).at(-1)).toBe('0px');
  });

  it('clears while the app is hidden and recalculates when it returns', () => {
    const { document, viewport } = setup();
    trackVisualViewport();

    viewport.height = 500;
    viewport.dispatchEvent(new Event('resize'));
    document.visibilityState = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(appliedHeights(document).at(-1)).toBe('0px');

    document.visibilityState = 'visible';
    viewport.dispatchEvent(new Event('resize'));
    expect(appliedHeights(document).at(-1)).toBe('300px');
  });
});

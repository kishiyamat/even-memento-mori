/** Adds document scroll room for the portion of the page covered by an on-screen keyboard. */
export function trackVisualViewport(): void {
  const viewport = window.visualViewport;
  if (!viewport) return;

  let lastAppliedHeight: number | null = null;
  const update = () => {
    if (document.visibilityState === 'hidden') {
      apply(0);
      return;
    }

    // offsetTop is the visual viewport's position within the layout viewport.
    // It can increase when WebKit pans a focused field above the keyboard, but
    // that pan does not reduce the document's required scroll room.
    const heightDelta =
      viewport.scale === 1
        ? Math.max(0, Math.round(window.innerHeight - viewport.height))
        : 0;
    apply(heightDelta);
  };

  const apply = (obscured: number) => {
    if (obscured === lastAppliedHeight) return;
    document.documentElement.style.setProperty(
      '--keyboard-obscured-height',
      `${obscured}px`,
    );
    lastAppliedHeight = obscured;
  };

  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  window.addEventListener('resize', update);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pageshow', update);
  update();
}

/** Adds document scroll room for the portion of the page covered by an on-screen keyboard. */
export function trackVisualViewport(): void {
  const viewport = window.visualViewport;
  if (!viewport) return;

  let lastAppliedHeight: number | null = null;
  const update = () => {
    const obscured =
      viewport.scale === 1
        ? Math.max(
            0,
            Math.round(
              window.innerHeight - viewport.offsetTop - viewport.height,
            ),
          )
        : 0;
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
  update();
}

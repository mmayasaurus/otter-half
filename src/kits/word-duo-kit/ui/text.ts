// Large text (a root font of 20 px or more): side-by-side layouts give way to stacked ones.
import { useLayoutEffect, useState } from 'react';

export const isLargeText = (): boolean => parseFloat(getComputedStyle(document.documentElement).fontSize) >= 20;

/**
 * `ref` goes on an element with text in it. There is no event for a changed text size, but such an element changes its
 * own size with it (the page does not: a Screen scrolls inside a fixed frame).
 */
export function useLargeText(): { large: boolean; ref: (el: Element | null) => void } {
  const [el, setEl] = useState<Element | null>(null);
  const [large, setLarge] = useState(isLargeText);
  useLayoutEffect(() => {
    if (!el) return;
    const read = (): void => setLarge(isLargeText());
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const watcher = new ResizeObserver(read);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [el]);
  return { large, ref: setEl };
}

// Large text (a root font of 20 px or more): side-by-side layouts give way to stacked ones.
import { useSyncExternalStore } from 'react';

export const isLargeText = (): boolean => parseFloat(getComputedStyle(document.documentElement).fontSize) >= 20;

function onResize(cb: () => void): () => void {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
}

/** Read again when the window changes size, which browsers also report when the reader zooms. */
export function useLargeText(): boolean {
  return useSyncExternalStore(onResize, isLargeText, () => false);
}

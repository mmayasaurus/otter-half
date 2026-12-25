// Canvas Kit — which paper is in use. 'auto' follows the theme that is really on screen.
import { useSyncExternalStore } from 'react';
import { onThemeChange } from '@/core/gamekit';
import type { PaperMode } from './render';
import type { Paper } from './types';

/** The app theme as the stylesheet sees it: html[data-theme], or the device setting when that is unset. */
export function currentPaper(): PaperMode {
  if (typeof document === 'undefined') return 'light';
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark' || attr === 'light') return attr;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function usePaper(paper: Paper = 'auto'): PaperMode {
  const auto = useSyncExternalStore(onThemeChange, currentPaper, () => 'light' as const);
  return paper === 'auto' ? auto : paper;
}

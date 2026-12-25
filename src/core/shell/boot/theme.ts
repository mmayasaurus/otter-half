// Applies the device's theme and motion preferences to <html>.
//   data-theme="light" | "dark"   resolved from PREF.theme ('system' follows the phone)
//   data-reduced-motion="true"    when PREF.reducedMotion is on (the OS setting is honoured by CSS and fx)
import { useEffect } from 'react';
import { PREF, usePref } from '@/core/prefs';

export type ThemePref = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export function resolveTheme(pref: ThemePref, systemDark: boolean): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref;
  return systemDark ? 'dark' : 'light';
}

/** Keep the browser chrome (status bar in the installed app) the colour of the page behind it. */
function syncThemeColor(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) return;
  const bg = getComputedStyle(document.body).backgroundColor;
  if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') meta.content = bg;
}

export function applyTheme(theme: ResolvedTheme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  // Wait a frame so the new tokens are computed before reading the background.
  requestAnimationFrame(syncThemeColor);
}

/** Mount once at the app root. */
export function useThemeSync(): ResolvedTheme {
  const [pref] = usePref<ThemePref>(PREF.theme, 'system');
  const [reduced] = usePref<boolean>(PREF.reducedMotion, false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => applyTheme(resolveTheme(pref, media.matches));
    apply();
    if (pref !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [pref]);

  useEffect(() => {
    const root = document.documentElement;
    if (reduced) root.dataset.reducedMotion = 'true';
    else delete root.dataset.reducedMotion;
  }, [reduced]);

  const systemDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true;
  return resolveTheme(pref, systemDark);
}

// Theme colours for canvas drawing. A <canvas> cannot use Tailwind classes or CSS variables, so this
// resolves the semantic tokens ('primary', 'surface', 'ink' …) to real colour strings, and tells you
// when they change (Night Cove toggled while a game is open).

import { useCallback, useRef, useSyncExternalStore } from 'react';

/** Any semantic colour token of the UI kit: 'bg', 'surface', 'ink-2', 'primary-soft', 'shell' … */
export type TokenName = string;

/** Used only when a token cannot be read (tests, a page without the theme stylesheet). */
const FALLBACK: Record<string, string> = {
  bg: '#f7ebd5',
  surface: '#fffaf0',
  'surface-2': '#f2e3c9',
  ink: '#1c3432',
  line: '#e4d3b4',
  primary: '#0f5f5c',
  accent: '#b6372a',
};

/**
 * Resolve tokens to CSS colour strings right now: `themeColors(['primary', 'surface-2']).primary`.
 * Reading computed styles is not free — call it on mount and on theme changes, never per frame.
 */
export function themeColors<K extends TokenName>(names: readonly K[], element?: Element | null): Record<K, string> {
  const out = {} as Record<K, string>;
  let style: CSSStyleDeclaration | null = null;
  try {
    if (typeof document !== 'undefined') style = getComputedStyle(element ?? document.documentElement);
  } catch {
    style = null;
  }
  for (const name of names) {
    const value =
      style?.getPropertyValue(`--color-${name}`).trim() || style?.getPropertyValue(`--oh-${name}`).trim() || '';
    out[name] = value || (FALLBACK[name] ?? '#1c3432');
  }
  return out;
}

/** Called whenever the light / dark theme may have changed. Returns an unsubscribe function. */
export function onThemeChange(fn: () => void): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(fn);
  observer?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
  const media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  media?.addEventListener?.('change', fn);
  return () => {
    observer?.disconnect();
    media?.removeEventListener?.('change', fn);
  };
}

/**
 * React hook: resolved token colours that follow the theme. The returned object keeps its identity
 * until a colour really changes, so it is safe to use in effects and in `render`.
 *
 *     const c = useThemeColors(['bg', 'primary', 'accent']);
 *     render={(ctx) => { ctx.fillStyle = c.primary; … }}
 */
export function useThemeColors<K extends TokenName>(names: readonly K[]): Record<K, string> {
  const key = names.join('|');
  const cache = useRef<{ signature: string; colors: Record<K, string> } | null>(null);
  const read = useCallback((): Record<K, string> => {
    const colors = themeColors(key.split('|') as K[]);
    const signature = `${key}=${(Object.values(colors) as string[]).join('|')}`;
    if (cache.current?.signature !== signature) cache.current = { signature, colors };
    return cache.current.colors;
  }, [key]);
  return useSyncExternalStore(onThemeChange, read, read);
}

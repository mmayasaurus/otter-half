// Small shared pieces used by several Stage Kit components. Kit-internal.
import { useEffect, useSyncExternalStore } from 'react';
import type { CSSProperties, JSX, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { hasBannedPhrase, safeColor } from './logic';
import type { Who } from './types';
import './stage.css';

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/** Text for assistive tech only. */
export function SrOnly(p: { children: ReactNode; id?: string; live?: 'polite' | 'off'; role?: 'status'; atomic?: boolean }): JSX.Element {
  return (
    <span id={p.id} className="psk-sr-only" role={p.role} aria-live={p.live} aria-atomic={p.atomic}>
      {p.children}
    </span>
  );
}

/** Text that may hold one very long word (a typed answer, a name): it wraps inside a button instead of spilling out. */
export function Wrap(p: { children: ReactNode }): JSX.Element {
  return <span className="min-w-0 [overflow-wrap:anywhere]">{p.children}</span>;
}

/** Below this many rem across, the text is so large (a phone at about 150% and up) that side by side stops working. */
const LARGE_TEXT_REM = 16;

function isLargeText(): boolean {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return window.innerWidth / rem < LARGE_TEXT_REM;
}

function watchTextSize(changed: () => void): () => void {
  let later: ReturnType<typeof setTimeout> | undefined;
  const onResize = () => {
    changed();
    // With reduced motion the app's styles give every change a tiny transition, the root's font size included. Until it
    // ends the old size is what can be read, so look once more.
    clearTimeout(later);
    later = setTimeout(changed, 120);
  };
  window.addEventListener('resize', onResize);
  return () => {
    clearTimeout(later);
    window.removeEventListener('resize', onResize);
  };
}

/** True when the phone's text size leaves room for one column only. */
export function useLargeText(): boolean {
  return useSyncExternalStore(watchTextSize, isLargeText, () => false);
}

/** True when movement is allowed. Read once per component (spec 4.1 rule 3). */
export function useMotion(): boolean {
  return !useReducedMotion();
}

/** `who.color` when it is a valid hex, else the `primary` token. Only for stripes, rings, borders, underlines, tints. */
export function tintOf(who: Who | undefined): string {
  return safeColor(who?.color) ?? 'var(--color-primary, var(--oh-primary))';
}

export function tintStyle(who: Who | undefined, property: 'borderColor' | 'backgroundColor' | 'textDecorationColor' | 'color'): CSSProperties {
  return { [property]: tintOf(who) };
}

const warned = new Set<string>();

function isDev(): boolean {
  try {
    return import.meta.env.DEV === true;
  } catch {
    return false;
  }
}

/** Development only: one console.warn per component and string when caller copy uses a banned phrase. */
export function useCopyGuard(component: string, texts: (string | undefined)[]): void {
  const joined = texts.filter((t): t is string => typeof t === 'string').join('\n');
  useEffect(() => {
    if (!isDev() || joined === '') return;
    for (const text of joined.split('\n')) {
      if (!hasBannedPhrase(text)) continue;
      const key = `${component}:${text}`;
      if (warned.has(key)) continue;
      warned.add(key);
      console.warn(`[party-stage-kit] <${component}> copy uses a phrase the Sandbar avoids: "${text}". Say what is ready for the reader instead.`);
    }
  }, [component, joined]);
}

/** Development only: a one-off warning (per message). */
export function devWarnOnce(message: string): void {
  if (!isDev() || warned.has(message)) return;
  warned.add(message);
  console.warn(`[party-stage-kit] ${message}`);
}

/** Tests only. */
export function resetDevWarnings(): void {
  warned.clear();
}

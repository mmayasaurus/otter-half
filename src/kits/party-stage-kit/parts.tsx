// Small shared pieces used by several Stage Kit components. Kit-internal.
import { useEffect } from 'react';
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

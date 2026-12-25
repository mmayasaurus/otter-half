// Reduced-motion awareness and two tiny DOM "juice" helpers (shake, pulse).
//
// Motion is reduced when EITHER the in-app preference (PREF.reducedMotion) is on OR the operating
// system asks for it (`prefers-reduced-motion: reduce`).

import { useSyncExternalStore } from 'react';
import { PREF, getPref, subscribePref } from '@/core/prefs';

const QUERY = '(prefers-reduced-motion: reduce)';

function systemQuery(): MediaQueryList | null {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;
  } catch {
    return null;
  }
}

/** Should motion be reduced right now? Usable anywhere (loops, effects, non-React code). */
export function prefersReducedMotion(): boolean {
  if (getPref<boolean>(PREF.reducedMotion, false) === true) return true;
  return systemQuery()?.matches === true;
}

function subscribe(onChange: () => void): () => void {
  const offPref = subscribePref(PREF.reducedMotion, onChange);
  const mq = systemQuery();
  mq?.addEventListener?.('change', onChange);
  return () => {
    offPref();
    mq?.removeEventListener?.('change', onChange);
  };
}

/**
 * React hook: true when motion should be reduced. Re-renders when the in-app preference or the
 * system setting changes. Use it to swap movement for fades / instant changes.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}

export interface ShakeOptions {
  /** Peak offset in CSS px. Default 6. */
  intensity?: number;
  /** Milliseconds. Default 320. */
  duration?: number;
  /** 'x' (default, a "no" head-shake), 'y' or 'both'. */
  axis?: 'x' | 'y' | 'both';
}

export interface PulseOptions {
  /** Peak scale. Default 1.12. */
  scale?: number;
  /** Milliseconds. Default 260. */
  duration?: number;
}

function animate(
  el: Element | null | undefined,
  frames: Keyframe[],
  duration: number,
  easing: string,
  additive = true,
): Animation | null {
  if (!el || typeof (el as HTMLElement).animate !== 'function') return null;
  try {
    // Transforms are ADDED to whatever transform the element already has (so a centred or rotated
    // element stays put); opacity must replace, because adding to an opacity of 1 changes nothing.
    return (el as HTMLElement).animate(frames, { duration, easing, composite: additive ? 'add' : 'replace' });
  } catch {
    try {
      // Older engines: no additive composition — fall back to a plain (replacing) animation.
      return (el as HTMLElement).animate(frames, { duration, easing });
    } catch {
      return null;
    }
  }
}

/**
 * Shake an element (wrong move, hit taken). The animation composes with whatever transform the
 * element already has and removes itself. With reduced motion it becomes a brief dim instead.
 */
export function shake(el: Element | null | undefined, options: ShakeOptions = {}): void {
  if (!el) return;
  const duration = options.duration ?? 320;
  if (prefersReducedMotion()) {
    animate(el, [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], Math.min(duration, 240), 'ease-in-out', false);
    return;
  }
  const amp = options.intensity ?? 6;
  const axis = options.axis ?? 'x';
  const steps = [1, -0.85, 0.65, -0.45, 0.28, -0.14, 0];
  const frames: Keyframe[] = [{ transform: 'translate(0px, 0px)' }];
  steps.forEach((k, i) => {
    const x = axis === 'y' ? 0 : amp * k;
    const y = axis === 'x' ? 0 : amp * k * (axis === 'both' && i % 2 ? -1 : 1);
    frames.push({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` });
  });
  animate(el, frames, duration, 'linear');
}

/**
 * A quick grow-and-settle (score changed, item collected). With reduced motion it becomes a soft
 * brighten instead of a scale.
 */
export function pulse(el: Element | null | undefined, options: PulseOptions = {}): void {
  if (!el) return;
  const duration = options.duration ?? 260;
  if (prefersReducedMotion()) {
    animate(el, [{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], Math.min(duration, 240), 'ease-in-out', false);
    return;
  }
  const peak = options.scale ?? 1.12;
  animate(
    el,
    [
      { transform: 'scale(1)' },
      { transform: `scale(${peak})`, offset: 0.35 },
      { transform: `scale(${(1 - (peak - 1) * 0.25).toFixed(3)})`, offset: 0.7 },
      { transform: 'scale(1)' },
    ],
    duration,
    'ease-out',
  );
}

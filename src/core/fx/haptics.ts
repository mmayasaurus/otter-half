// Haptics through `navigator.vibrate`, with named patterns and a silent fallback.
//
// Vibration exists on Android browsers and installed PWAs; iOS has never shipped it, where every
// call here is a no-op. One partner may feel haptics and the other not — so haptics must only ever
// ACCOMPANY a visual or audible cue, never carry information on their own.

import { PREF, getPref } from '@/core/prefs';

/** Vibration patterns in milliseconds: a duration, or [on, off, on, …]. */
export const HAPTIC_PATTERNS = {
  /** The lightest tick: a key press, a selection change. */
  tap: 8,
  /** A soft confirmation: toggles, picking something up. */
  light: 12,
  /** A firm confirmation: placing a piece, sending. */
  medium: 20,
  /** A thump: a collision, a big drop. */
  heavy: 34,
  /** Two rising pulses: solved, won, saved. */
  success: [14, 55, 26],
  /** Two equal blunt pulses: cannot do that. */
  error: [30, 45, 30],
} as const satisfies Record<string, number | readonly number[]>;

export type HapticName = keyof typeof HAPTIC_PATTERNS;

function vibrateFn(): ((pattern: number | number[]) => boolean) | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & { vibrate?: (pattern: number | number[]) => boolean };
  return typeof nav.vibrate === 'function' ? nav.vibrate.bind(nav) : null;
}

function enabled(): boolean {
  return getPref<boolean>(PREF.haptics, true) !== false;
}

function run(pattern: number | readonly number[]): boolean {
  try {
    if (!enabled()) return false;
    const vibrate = vibrateFn();
    if (!vibrate) return false;
    // Before the first touch Chrome refuses, and logs an error it does not throw: a cue that plays by itself after a
    // deep link (a board that washes in, a verdict toast) must stay silent.
    if (navigator.userActivation?.hasBeenActive === false) return false;
    const safe =
      typeof pattern === 'number'
        ? Math.min(Math.max(0, Math.round(pattern)), 400)
        : pattern.slice(0, 12).map((ms) => Math.min(Math.max(0, Math.round(Number(ms) || 0)), 400));
    // A new pattern replaces one still playing, so the latest cue always wins. Browsers may
    // throw in odd embeds.
    return vibrate(safe) !== false;
  } catch {
    return false;
  }
}

export const haptics = {
  tap: (): void => void run(HAPTIC_PATTERNS.tap),
  light: (): void => void run(HAPTIC_PATTERNS.light),
  medium: (): void => void run(HAPTIC_PATTERNS.medium),
  heavy: (): void => void run(HAPTIC_PATTERNS.heavy),
  success: (): void => void run(HAPTIC_PATTERNS.success),
  error: (): void => void run(HAPTIC_PATTERNS.error),
  /**
   * A custom pattern in milliseconds — a duration or [on, off, on, …] (each part capped at 400 ms,
   * at most 12 parts). Returns true when the device accepted it.
   */
  pattern: (pattern: number | readonly number[]): boolean => run(pattern),
  /** Stop any vibration in progress. */
  cancel(): void {
    try {
      vibrateFn()?.(0);
    } catch {
      /* nothing to cancel */
    }
  },
  /** Can this device vibrate at all? (False on iOS and desktop.) */
  get supported(): boolean {
    return vibrateFn() !== null;
  },
  /** Is the haptics preference on? */
  get enabled(): boolean {
    return enabled();
  },
};

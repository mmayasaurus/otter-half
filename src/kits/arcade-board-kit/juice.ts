// Juice presets shared by the arcade: the cascade pitch ladder, the throttled chain pop, shake presets and
// the calm-effects switch. Everything here is device-local presentation — never feed it into game rules.
// Sound and haptics always go through the platform (`sfx`, `haptics`) so the app-wide switches apply.

import { haptics, prefersReducedMotion, sfx, useReducedMotion } from '@/core/fx';
import { getPref, setPref, usePref } from '@/core/prefs';

// ---------- calm effects ----------

/** Device-local preference key (boolean, default false). `arcade-kit` may read or write the same key. */
export const CALM_PREF_KEY = 'arcade.calmEffects';

/** Non-hook read for canvas code: platform reduced motion OR this phone's calm-effects switch. */
export function isCalmEffects(): boolean {
  return getPref<boolean>(CALM_PREF_KEY, false) === true || prefersReducedMotion();
}

/** True when the platform reduced-motion setting is on OR this phone's calm-effects switch is on. */
export function useCalmEffects(): boolean {
  const reduced = useReducedMotion();
  const [calm] = usePref<boolean>(CALM_PREF_KEY, false);
  return reduced || calm === true;
}

/** The switch itself (device-local preference, never synced). */
export function setCalmEffects(on: boolean): void {
  setPref<boolean>(CALM_PREF_KEY, on === true);
}

/** Particle count to actually spawn: n normally, ceil(n / 2) under calm effects. */
export function particleBudget(n: number): number {
  const count = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  return isCalmEffects() ? Math.ceil(count / 2) : count;
}

/** Two-frame cycle helper: 0 or 1 from a time; always 0 under calm effects. */
export function otterFrame(timeMs: number, periodMs = 480): 0 | 1 {
  if (isCalmEffects() || !(periodMs > 0) || !Number.isFinite(timeMs)) return 0;
  const phase = ((timeMs % periodMs) + periodMs) % periodMs;
  return phase < periodMs / 2 ? 0 : 1;
}

// ---------- cascade ladder ----------

const PENTATONIC = [0, 2, 4, 7, 9] as const;
/** C5 major pentatonic over two octaves. */
const CHAIN_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0] as const;

function ladderStep(step: number): number {
  const s = Math.floor(Number.isFinite(step) ? step : 0);
  return Math.min(9, Math.max(0, s));
}

/** Semitones above the base note (C5) for cascade step 0, 1, 2 ...: major pentatonic, capped at step 9. */
export function chainSemitone(step: number): number {
  const s = ladderStep(step);
  return 12 * Math.floor(s / 5) + PENTATONIC[s % 5]!;
}

/** The matching frequency in Hz. */
export function chainFrequency(step: number): number {
  return CHAIN_HZ[ladderStep(step)]!;
}

/** Minimum gap between two played pops. */
export const CHAIN_POP_GAP_MS = 60;

export interface ChainPopDeps {
  /** Monotonic milliseconds. */
  clock: () => number;
  tone: (freq: number, seconds: number, opts: { type: 'triangle'; volume: number; delay?: number }) => void;
  haptic: (strength: 'light' | 'medium') => void;
  calm: () => boolean;
}

/**
 * Build a chain-pop player around injected effects (the exported `playChainPop` is one of these bound to the
 * platform). Returns true when the pop was played, false when the leading-edge throttle dropped it.
 */
export function makeChainPopper(deps: ChainPopDeps): (step: number) => boolean {
  let last = -Infinity;
  return (step: number): boolean => {
    const t = deps.clock();
    if (t - last < CHAIN_POP_GAP_MS) return false;
    last = t;
    const calm = deps.calm();
    const raw = Math.max(0, Math.floor(Number.isFinite(step) ? step : 0));
    const s = calm ? Math.min(raw, 4) : raw;
    const volume = calm ? 0.3 : 0.5;
    deps.tone(chainFrequency(s), 0.09, { type: 'triangle', volume });
    // Past the top of the ladder the pop gains a sparkle octave.
    if (s >= 10) deps.tone(chainFrequency(s) * 2, 0.09, { type: 'triangle', volume: volume / 2, delay: 0.03 });
    deps.haptic(calm || s < 3 ? 'light' : 'medium');
    return true;
  };
}

function monotonicMs(): number {
  const perf = globalThis.performance;
  return perf && typeof perf.now === 'function' ? perf.now() : 0;
}

let platformPopper: ((step: number) => boolean) | null = null;

/** Play the cascade pop for this step through platform sfx (and a light haptic). At most one per 60 ms. */
export function playChainPop(step: number): void {
  if (!platformPopper) {
    platformPopper = makeChainPopper({
      clock: monotonicMs,
      tone: (freq, seconds, opts) => sfx.tone(freq, seconds, opts),
      haptic: (strength) => (strength === 'medium' ? haptics.medium() : haptics.light()),
      calm: isCalmEffects,
    });
  }
  platformPopper(step);
}

// ---------- shake ----------

export type ShakeSize = 'small' | 'medium' | 'big';

const SHAKES: Readonly<Record<ShakeSize, { ms: number; px: number }>> = {
  small: { ms: 120, px: 3 },
  medium: { ms: 200, px: 6 },
  big: { ms: 320, px: 10 },
};

/** null under calm effects or reduced motion. */
export function shakeSpec(size: ShakeSize): { ms: number; px: number } | null {
  if (isCalmEffects()) return null;
  const spec = SHAKES[size];
  return spec ? { ms: spec.ms, px: spec.px } : null;
}

/**
 * Offset to apply to the playfield `elapsedMs` into a shake; { dx: 0, dy: 0 } once it is over. Translate the
 * playfield only (never the HUD) and never let the offset touch input mapping or logic.
 */
export function shakeOffset(spec: { ms: number; px: number }, elapsedMs: number): { dx: number; dy: number } {
  if (!(elapsedMs >= 0) || elapsedMs >= spec.ms || !(spec.ms > 0)) return { dx: 0, dy: 0 };
  const k = 1 - elapsedMs / spec.ms;
  const amp = spec.px * k * k;
  return { dx: amp * Math.sin(elapsedMs * 0.11), dy: amp * Math.cos(elapsedMs * 0.13) * 0.6 };
}

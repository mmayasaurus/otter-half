// The pure gain laws of the sound engine.

export const MASTER_HEADROOM = 0.8;
/** `musicBus()` of `@/core/fx` runs at half gain; this brings the ambience back to its own volume law. */
export const MUSIC_BUS_MAKEUP = 2;
export const STOP_TAIL_SEC = 20;
export const FADE_IN_SEC = 3;
export const FADE_OUT_SEC = 4;
export const CROSS_FADE_OUT_SEC = 2;
/** The engine stops this long after the last soundscape control has gone. */
export const LINGER_MS = 1500;

export function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}

/** Master gain for a 0..1 volume: a square law feels even under the thumb, with headroom for the mix. */
export function masterGain(volume: number): number {
  const v = clamp01(volume);
  return v * v * MASTER_HEADROOM;
}

/** Gain of one layer's node: the listener's layer gain times the recipe's own mix trim, clamped 0..1. */
export function layerNodeGain(layerGain: number, defaultMix = 1): number {
  return clamp01(clamp01(layerGain) * Math.max(0, defaultMix));
}

/**
 * The stop-after envelope: 1 until `tailSec` before `stopAt`, then a straight line down to 0 at `stopAt`,
 * and 0 after. With no `stopAt` it is always 1.
 */
export function stopGain(nowMs: number, stopAt: number | null | undefined, tailSec = STOP_TAIL_SEC): number {
  if (stopAt === null || stopAt === undefined) return 1;
  const left = stopAt - nowMs;
  if (left <= 0) return 0;
  const tail = Math.max(0, tailSec) * 1000;
  if (tail === 0 || left >= tail) return 1;
  return left / tail;
}

/** Whole seconds until the stop, for "Fades out in N min"; undefined when playing until stopped. */
export function remainingSecFor(nowMs: number, stopAt: number | null | undefined): number | undefined {
  if (stopAt === null || stopAt === undefined) return undefined;
  return Math.max(0, Math.ceil((stopAt - nowMs) / 1000));
}

/** Grains a second after the scheduler fell behind `halvings` times (it halves until it catches up). */
export function throttledRate(rate: number, halvings: number): number {
  return rate / 2 ** Math.max(0, Math.min(6, halvings));
}

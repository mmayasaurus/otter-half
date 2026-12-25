// Geometry of the swell scene in its 360 x 320 box. Pure numbers, shared by the frame loop and the tests.
import type { BreathFrame } from '../types';

export const SCENE_W = 360;
export const SCENE_H = 320;
/** Water surface with empty lungs, and with full lungs: 60 units of travel. */
export const TROUGH_Y = 214;
export const CREST_Y = 154;
export const RIPPLE_AMP = 5;
export const SOLO_X = 180;
export const SOLO_SIZE = 172;
export const DUET_X = [124, 236] as const;
export const DUET_SIZE = 148;

const WAVES = 1.5;

export function baseY(lungs: number): number {
  return TROUGH_Y - (TROUGH_Y - CREST_Y) * Math.min(1, Math.max(0, lungs));
}

/** Height of the water at `x`: a gentle ripple over the base line. */
export function surfaceY(x: number, base: number, tSec: number, amp = RIPPLE_AMP): number {
  return base - amp * Math.sin((2 * Math.PI * WAVES * x) / SCENE_W + 0.6 * tSec);
}

/** Tilt of the surface at `x` in degrees, clockwise positive (SVG y points down). */
export function surfaceTilt(x: number, tSec: number, amp = RIPPLE_AMP): number {
  const k = (2 * Math.PI * WAVES) / SCENE_W;
  return (Math.atan(-amp * k * Math.cos(k * x + 0.6 * tSec)) * 180) / Math.PI;
}

/** The surface as an open path from `from` to `to`; wide enough to fill a scene that is wider than its box. */
export function surfacePath(base: number, tSec: number, amp = RIPPLE_AMP, from = -120, to = 480, step = 12): string {
  let d = `M${from} ${surfaceY(from, base, tSec, amp).toFixed(1)}`;
  for (let x = from + step; x <= to; x += step) d += `L${x} ${surfaceY(x, base, tSec, amp).toFixed(1)}`;
  return d;
}

/** The surface closed far below the scene, ready to fill. */
export function waterPath(base: number, tSec: number, amp = RIPPLE_AMP): string {
  return `${surfacePath(base, tSec, amp)}L480 1400L-120 1400Z`;
}

/**
 * The tide gauge shown under reduced motion: like `lungs`, but a straight line inside each phase.
 */
export function gaugeLevel(frame: BreathFrame, hasTopUp: boolean): number {
  if (frame.ended) return 0;
  const p = frame.progress;
  switch (frame.phase.kind) {
    case 'in':
      return p * (hasTopUp ? 0.8 : 1);
    case 'top-up':
      return 0.8 + 0.2 * p;
    case 'hold':
      return 1;
    case 'out':
      return 1 - p;
    case 'rest':
      return 0;
  }
}

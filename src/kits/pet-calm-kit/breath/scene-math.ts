// Geometry of the swell scene in its 360 x 320 box. Pure numbers, shared by the frame loop and the tests.
import type { BreathFrame } from '../types';

export const SCENE_W = 360;
export const SCENE_H = 320;
/** How far the drawing runs past its box on either side, for a scene that is wide and low. */
export const SCENE_LEFT = -255;
export const SCENE_RIGHT = 615;
/** The band the otters move in, whiskers at high water to paws at low water. Only sky and deep water lie outside it. */
const BUSY_H = 250;
/** How far to scroll so that a line of words shows: the least that does it, never past its first line. */
export function scrollToShow(box: { top: number; bottom: number }, words: { top: number; bottom: number }): number {
  if (words.top < box.top) return words.top - box.top;
  return Math.max(0, Math.min(words.bottom - box.bottom, words.top - box.top));
}
/** Water surface with empty lungs, and with full lungs: 60 units of travel. */
export const TROUGH_Y = 214;
export const CREST_Y = 154;
export const RIPPLE_AMP = 5;
export const SOLO_X = 180;
export const SOLO_SIZE = 172;
export const DUET_X = [124, 236] as const;
export const DUET_SIZE = 148;

const WAVES = 1.5;

/** Pixels per scene unit: the full width if the busy band fits the height, so a low scene crops sky, not otters. */
export function sceneScale(width: number, height: number): number {
  return Math.min(width / SCENE_W, height / BUSY_H, 1.5);
}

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
export function surfacePath(base: number, tSec: number, amp = RIPPLE_AMP, from = SCENE_LEFT, to = SCENE_RIGHT, step = 15): string {
  let d = `M${from} ${surfaceY(from, base, tSec, amp).toFixed(1)}`;
  for (let x = from + step; x <= to; x += step) d += `L${x} ${surfaceY(x, base, tSec, amp).toFixed(1)}`;
  return d;
}

/** The surface closed far below the scene, ready to fill. */
export function waterPath(base: number, tSec: number, amp = RIPPLE_AMP): string {
  return `${surfacePath(base, tSec, amp)}L${SCENE_RIGHT} 1400L${SCENE_LEFT} 1400Z`;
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

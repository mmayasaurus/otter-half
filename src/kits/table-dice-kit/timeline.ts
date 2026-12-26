// The timing and cosmetics of a tumble, as plain functions. Nothing here knows or changes a die's real value,
// and nothing here is random: flickering faces and resting tilts are fixed patterns, the same on both phones.
import type { Comfort } from '@/kits/table-core-kit';
import { BLANK, HIDDEN } from './types';

export const FACE_TICK_MS = 70;
export const POP_MS = 120;
export const FADE_MS = 180;
export const FADE_SETTLE_MS = 200;
export const FLIP_HALF_MS = 110;
export const FLIP_STAGGER_MS = 60;

const TILTS = [-6, 4, -3, 7, -5, 2, 5];

/** When the j-th free die lands, in ms. */
export function landAt(j: number, speed: number): number {
  return Math.min(500 + 40 * j, 700) / speed;
}

/** The platform drops a sound that follows the same one within 28 ms; this leaves room for a late timer. */
const CLICK_GAP_MS = 32;

/** When the j-th free die is heard to land: as it lands, but never so close to the last click that it is dropped. */
export function clickAt(j: number, speed: number): number {
  return j === 0 ? landAt(0, speed) : Math.max(landAt(j, speed), clickAt(j - 1, speed) + CLICK_GAP_MS);
}

/** How far the j-th free die spins, in degrees: alternate directions, always ending square to its rest. */
export function spinOf(j: number): number {
  return (j % 2 === 0 ? 1 : -1) * (360 + 90 * (j % 3));
}

/** Playback speed as a divisor, or null when animation is off. */
export function speedOf(speed: Comfort['speed'] | undefined): number | null {
  if (speed === 'off') return null;
  return speed === 0.5 || speed === 2 ? speed : 1;
}

export function restingTilt(i: number, rollId: string | number | undefined): number {
  const text = String(rollId ?? 0);
  let hash = 0;
  for (let k = 0; k < text.length; k++) hash += text.charCodeAt(k);
  return TILTS[(i * 3 + hash) % TILTS.length]!;
}

/** Faces to flicker through: 6, unless the tray holds a bigger value. */
export function cosmeticSides(dice: readonly number[]): number {
  return Math.max(6, ...dice);
}

/**
 * The faces the j-th die flickers through before it lands. No face repeats twice in a row, and the last one is
 * never the real value, so the landing always reads as a change. `sides` is at least 6.
 */
export function cosmeticFaces(j: number, ticks: number, sides: number, final?: number): number[] {
  const faces: number[] = [];
  for (let tick = 0; tick < ticks; tick++) {
    let face = ((j * 7 + tick * 5 + 3) % sides) + 1;
    while (face === faces[tick - 1] || (tick === ticks - 1 && face === final)) face = (face % sides) + 1;
    faces.push(face);
  }
  return faces;
}

/** Slots that move in a tumble: not held, not set aside, not empty. */
export function freeSlots(dice: readonly number[], held?: readonly boolean[], locked?: readonly boolean[]): number[] {
  return dice.flatMap((v, i) => (v !== BLANK && !held?.[i] && !locked?.[i] ? [i] : []));
}

/** Slots whose face-down die has just been turned up. */
export function revealedSlots(before: readonly number[], after: readonly number[]): number[] {
  return after.flatMap((v, i) => (before[i] === HIDDEN && v >= 1 ? [i] : []));
}

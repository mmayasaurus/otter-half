// Sea-state pad maths (spec 4.1). x is pleasantness, y is energy, both in [-1, 1].
import type { SeaState } from './types';

export const DEAD_ZONE = 0.15;
export const PRESET: Record<SeaState, { x: number; y: number }> = {
  sparkling: { x: 0.6, y: 0.6 },
  still: { x: 0.6, y: -0.6 },
  choppy: { x: -0.6, y: 0.6 },
  foggy: { x: -0.6, y: -0.6 },
};

export const clamp1 = (v: number): number => Math.max(-1, Math.min(1, v));
export const round2 = (v: number): number => Math.round(v * 100) / 100 + 0; // + 0 turns -0 into 0

/** Pointer position inside a square pad (centre cx, cy; half-side h) to pad coordinates, rounded to 2 decimals. */
export function fromPointer(px: number, py: number, cx: number, cy: number, h: number): { x: number; y: number } {
  if (!(h > 0)) return { x: 0, y: 0 };
  return { x: round2(clamp1((px - cx) / h)), y: round2(clamp1((cy - py) / h)) };
}

/** null inside the dead zone; otherwise the quadrant (zero counts as pleasant / high energy). */
export function padToState(x: number, y: number): SeaState | null {
  if (Math.hypot(x, y) < DEAD_ZONE) return null;
  if (x >= 0) return y >= 0 ? 'sparkling' : 'still';
  return y >= 0 ? 'choppy' : 'foggy';
}

export function depth(x: number, y: number): 1 | 2 | 3 {
  const m = Math.max(Math.abs(x), Math.abs(y));
  return m < 0.45 ? 1 : m < 0.8 ? 2 : 3;
}

export const isRough = (s: SeaState): boolean => s === 'choppy' || s === 'foggy';
export const isPleasant = (s: SeaState): boolean => !isRough(s);

/** "A touch choppy" · "Still" · "Very sparkling". */
export function depthPhrase(state: SeaState, d: 1 | 2 | 3): string {
  if (d === 1) return `A touch ${state}`;
  if (d === 3) return `Very ${state}`;
  return state.charAt(0).toUpperCase() + state.slice(1);
}

/** Move the float one keyboard step (0.1) and clamp. */
export function nudge(p: { x: number; y: number }, dx: number, dy: number): { x: number; y: number } {
  return { x: round2(clamp1(p.x + dx * 0.1)), y: round2(clamp1(p.y + dy * 0.1)) };
}

/**
 * Whether the pad has room for its corner names side by side: the two longest, their icons and margins, in the size
 * the letters really have. Large text gets the list instead.
 */
export const padFits = (size: number, rem: number): boolean => size >= rem * 9 + 96;

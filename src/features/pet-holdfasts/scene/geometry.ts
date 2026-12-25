// Where everything in the garden stands (spec 4.7). Pure: pixels in, pixels out.
import { seeded } from '../logic/text';

export const SURFACE = 0.14;
export const SEABED = 0.88;
export const FRONT_ROW = 6;
const BACK = { scale: 0.8, opacity: 0.7, lift: 14 };
const BLADE_EVERY = 28;
export const LANTERNS_DRAWN = 8;
export const FRONDS_DRAWN = 5;
/** the part of a canopy stalk that lies along the surface */
const BEND = 0.18;

export const sceneHeight = (viewport: number): number => Math.round(Math.min(520, Math.max(340, viewport * 0.56)));
/** The Float widens with every stalk that ever reached the light, archived ones included. */
export const matWidth = (canopyCount: number, w: number): number => (0.28 + 0.06 * Math.min(12, Math.max(0, canopyCount))) * w;

export interface Place { id: string; x: number; y: number; scale: number; opacity: number; row: 'front' | 'back' }

export function placeStalks(ids: readonly string[], w: number, h: number): Place[] {
  const sorted = [...ids].sort();
  return sorted.map((id, n) => {
    const front = n < FRONT_ROW;
    const k = front ? Math.min(FRONT_ROW, sorted.length) : sorted.length - FRONT_ROW;
    const i = front ? n : n - FRONT_ROW;
    // A back stalk never stands exactly behind a front one: it steps half a place to the side.
    const x = (w * (i + 1)) / (k + 1);
    const hidden = !front && Array.from({ length: FRONT_ROW }, (_, j) => (w * (j + 1)) / (FRONT_ROW + 1)).some((fx) => Math.abs(fx - x) < w / 28);
    return {
      id, x: hidden ? x + w / (2 * (FRONT_ROW + 1)) : x, y: SEABED * h - (front ? 0 : BACK.lift),
      scale: front ? 1 : BACK.scale, opacity: front ? 1 : BACK.opacity, row: front ? 'front' as const : 'back' as const,
    };
  });
}

interface P { x: number; y: number }
export interface Shape {
  /** the stipe, with the rock at 0,0 and up being negative */
  path: string;
  tip: P;
  at(t: number): P;
  /** +1 or -1: the way the top lies along the surface */
  lean: 1 | -1;
}
const f = (n: number): string => n.toFixed(1);
const bez = (a: P, b: P, c: P, d: P, t: number): P => {
  const u = 1 - t;
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return { x: k[0] * a.x + k[1] * b.x + k[2] * c.x + k[3] * d.x, y: k[0] * a.y + k[1] * b.y + k[2] * c.y + k[3] * d.y };
};

/** A gentle S, the same every day for the same stalk. In the canopy the top bends over and lies on the water. */
export function stipe(id: string, height: number, canopy: boolean, lean?: 1 | -1): Shape {
  const side = seeded(id, 'side') < 0.5 ? -1 : 1;
  const sway = side * Math.min(height * 0.12, 7 + 8 * seeded(id, 'sway'));
  const over = lean ?? (side as 1 | -1);
  const top: P = { x: sway * 0.4, y: -height };
  const [p0, p1, p2] = [{ x: 0, y: 0 }, { x: sway * 1.6, y: -height / 3 }, { x: -sway * 1.4, y: (-height * 2) / 3 }];
  if (!canopy) {
    return {
      path: `M0 0C${f(p1.x)} ${f(p1.y)} ${f(p2.x)} ${f(p2.y)} ${f(top.x)} ${f(top.y)}`,
      tip: top, lean: over, at: (t) => bez(p0, p1, p2, top, t),
    };
  }
  const run = height * BEND;
  const neck: P = { x: top.x, y: -height + 12 };
  const q1: P = { x: neck.x, y: -height + 1 };
  const q2: P = { x: neck.x + over * run * 0.35, y: -height };
  const tip: P = { x: neck.x + over * run, y: -height + 1 };
  const split = 1 - BEND;
  return {
    path: `M0 0C${f(p1.x)} ${f(p1.y)} ${f(p2.x)} ${f(p2.y)} ${f(neck.x)} ${f(neck.y)}C${f(q1.x)} ${f(q1.y)} ${f(q2.x)} ${f(q2.y)} ${f(tip.x)} ${f(tip.y)}`,
    tip, lean: over,
    at: (t) => (t <= split ? bez(p0, p1, p2, neck, t / split) : bez(neck, q1, q2, tip, (t - split) / BEND)),
  };
}

export interface Sprig { x: number; y: number; side: 1 | -1; size: number }

/** Blades every 28 px, on alternate sides, smaller towards the tip. */
export function blades(id: string, shape: Shape, height: number): Sprig[] {
  const n = Math.floor(height / BLADE_EVERY);
  const first = seeded(id, 'blade') < 0.5 ? 1 : -1;
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.8) / (n + 0.4);
    return { ...shape.at(t), side: (i % 2 ? -first : first) as 1 | -1, size: 1.02 - 0.34 * t + 0.16 * seeded(id, `size${i}`) };
  });
}

/** Bulbs evenly spaced between 20% and 95% of the grown height, on alternate sides. */
export function bulbs(shape: Shape, lanterns: number): Sprig[] {
  const n = Math.min(LANTERNS_DRAWN, Math.max(0, lanterns));
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.6 : 0.2 + (0.75 * i) / (n - 1);
    return { ...shape.at(t), side: (i % 2 ? 1 : -1) as 1 | -1, size: 1 };
  });
}

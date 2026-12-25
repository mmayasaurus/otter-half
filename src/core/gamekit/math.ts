// Small numeric helpers for games: interpolation, clamping, easing, cheap collision tests.
//
// Determinism note: + - * / and Math.imul / Math.floor / Math.sqrt give identical results on every
// device, so `lerp`, `clamp`, `wrap`, `approach` are safe inside synced game rules. The easing curves
// that use Math.sin / Math.pow / Math.cos may differ in the last bit between engines — use them for
// what the player SEES (render, tweens, particles), never to decide a shared outcome.

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Linear interpolation: `a` at t = 0, `b` at t = 1 (t is not clamped). */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Where `v` sits between `a` and `b` as 0..1 (not clamped). Returns 0 when a === b. */
export function invLerp(a: number, b: number, v: number): number {
  return a === b ? 0 : (v - a) / (b - a);
}

/** Map `v` from the range [inA, inB] to [outA, outB] (not clamped). */
export function remap(v: number, inA: number, inB: number, outA: number, outB: number): number {
  return lerp(outA, outB, invLerp(inA, inB, v));
}

/** Limit `v` to [min, max]. NaN becomes `min`. */
export function clamp(v: number, min: number, max: number): number {
  if (!(v >= min)) return min;
  return v > max ? max : v;
}

/** Limit `v` to [0, 1]. */
export function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

/**
 * Wrap `v` into [min, max): `wrap(370, 0, 360) === 10`, `wrap(-1, 0, 4) === 3`.
 * With one bound it wraps into [0, min): `wrap(-1, 4) === 3`.
 */
export function wrap(v: number, min: number, max?: number): number {
  let lo = min;
  let hi = max as number;
  if (max === undefined) {
    lo = 0;
    hi = min;
  }
  const span = hi - lo;
  if (!(span > 0)) return lo;
  const m = (v - lo) % span;
  return (m < 0 ? m + span : m) + lo;
}

/** Move `current` toward `target` by at most `maxDelta`, never overshooting. */
export function approach(current: number, target: number, maxDelta: number): number {
  const d = target - current;
  if (Math.abs(d) <= maxDelta) return target;
  return current + (d > 0 ? maxDelta : -maxDelta);
}

/**
 * Frame-rate independent smoothing toward `target` (render-side only: uses Math.exp).
 * `lambda` is the stiffness per second — 8 is soft, 20 is snappy.
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/** Distance between two points. */
export function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Squared distance (no square root — use it to compare distances). */
export function dist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

/** Is the point inside the rectangle (edges included on the top/left, excluded on the bottom/right)? */
export function pointInRect(px: number, py: number, r: Rect): boolean {
  return px >= r.x && py >= r.y && px < r.x + r.w && py < r.y + r.h;
}

/** Do two axis-aligned rectangles overlap (touching edges do not count)? */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Do two circles overlap (touching does not count)? */
export function circlesOverlap(ax: number, ay: number, ar: number, bx: number, by: number, br: number): boolean {
  const r = ar + br;
  return dist2(ax, ay, bx, by) < r * r;
}

/** Does a circle overlap an axis-aligned rectangle? */
export function circleRectOverlap(cx: number, cy: number, cr: number, r: Rect): boolean {
  const nx = clamp(cx, r.x, r.x + r.w);
  const ny = clamp(cy, r.y, r.y + r.h);
  return dist2(cx, cy, nx, ny) < cr * cr;
}

// ---------------------------------------------------------------------------------------------
// Easing
// ---------------------------------------------------------------------------------------------

export type EaseFn = (t: number) => number;

const c1 = 1.70158;
const c2 = c1 * 1.525;
const c3 = c1 + 1;
const c4 = (2 * Math.PI) / 3;

function outBounce(t: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) {
    const u = t - 1.5 / d1;
    return n1 * u * u + 0.75;
  }
  if (t < 2.5 / d1) {
    const u = t - 2.25 / d1;
    return n1 * u * u + 0.9375;
  }
  const u = t - 2.625 / d1;
  return n1 * u * u + 0.984375;
}

/**
 * Easing curves, all mapping 0 → 0 and 1 → 1. `in*` starts slow, `out*` ends slow, `inOut*` both.
 * `*Back` and `outElastic` overshoot outside 0..1 on the way (that is their charm); the rest stay
 * inside 0..1.
 */
export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - (1 - t) * (1 - t) * (1 - t),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) * (1 - t) * (1 - t)),
  inQuart: (t: number) => t * t * t * t,
  outQuart: (t: number) => 1 - (1 - t) * (1 - t) * (1 - t) * (1 - t),
  inOutQuart: (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - 8 * (1 - t) * (1 - t) * (1 - t) * (1 - t)),
  inSine: (t: number) => (t === 1 ? 1 : 1 - Math.cos((t * Math.PI) / 2)),
  outSine: (t: number) => (t === 1 ? 1 : Math.sin((t * Math.PI) / 2)),
  inOutSine: (t: number) => (t === 1 ? 1 : -(Math.cos(Math.PI * t) - 1) / 2),
  inExpo: (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, 10 * t - 10)),
  outExpo: (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutExpo: (t: number) =>
    t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  inBack: (t: number) => (t === 1 ? 1 : c3 * t * t * t - c1 * t * t),
  outBack: (t: number) => (t === 0 ? 0 : 1 + c3 * (t - 1) * (t - 1) * (t - 1) + c1 * (t - 1) * (t - 1)),
  inOutBack: (t: number) =>
    t <= 0
      ? 0
      : t >= 1
        ? 1
        : t < 0.5
          ? (4 * t * t * ((c2 + 1) * 2 * t - c2)) / 2
          : ((2 * t - 2) * (2 * t - 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2,
  outElastic: (t: number) =>
    t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1,
  outBounce,
  inBounce: (t: number) => 1 - outBounce(1 - t),
  /** Hermite smoothstep: zero slope at both ends. */
  smooth: (t: number) => t * t * (3 - 2 * t),
} as const satisfies Record<string, EaseFn>;

export type EaseName = keyof typeof ease;

/** Resolve an easing given by name or as a function (default: `outCubic`). */
export function resolveEase(e: EaseName | EaseFn | undefined): EaseFn {
  if (typeof e === 'function') return e;
  return ease[e ?? 'outCubic'] ?? ease.outCubic;
}

/**
 * Sample a tween: the value between `from` and `to` at progress `t` (clamped to 0..1) along an
 * easing curve. Pure — for time-driven tweens that run by themselves see `createTweens()`.
 */
export function tween(from: number, to: number, t: number, easing?: EaseName | EaseFn): number {
  const p = clamp(t, 0, 1);
  return from + (to - from) * resolveEase(easing)(p);
}

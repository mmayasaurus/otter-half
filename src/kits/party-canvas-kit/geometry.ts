// Canvas Kit — page-unit maths: distances, path length, Ramer–Douglas–Peucker, curve flattening.
//
// Quantised space: x and y are integers 0..1023 across the page's width and height.
// Page units (u): the page is 1023 u wide, so ux = x and uy = y / aspect. Every distance below is in u.
import { LIMITS, Q_MAX, RULES } from './constants';
import type { Drawing, Stroke } from './types';

export function clampInt(v: number, min: number, max: number): number {
  const r = Math.round(v);
  if (!(r >= min)) return min; // also catches NaN
  return r > max ? max : r;
}

/** CSS pixel position on a pad of the given CSS size → quantised page coordinate. */
export function quantise(cssX: number, cssY: number, cssW: number, cssH: number): [number, number] {
  return [
    clampInt(cssW > 0 ? (cssX / cssW) * Q_MAX : 0, 0, Q_MAX),
    clampInt(cssH > 0 ? (cssY / cssH) * Q_MAX : 0, 0, Q_MAX),
  ];
}

/** Distance in page units between two quantised points. */
export function distU(x1: number, y1: number, x2: number, y2: number, aspect: number): number {
  const dx = x2 - x1;
  const dy = (y2 - y1) / aspect;
  return Math.sqrt(dx * dx + dy * dy);
}

export function pointCount(stroke: Stroke): number {
  return Math.floor(stroke.pts.length / 3);
}

/** Polyline length of a stroke in page units (0 for a single point). */
export function strokeLength(stroke: Stroke, aspect: number): number {
  const p = stroke.pts;
  let len = 0;
  for (let i = 3; i + 2 < p.length; i += 3) len += distU(p[i - 3], p[i - 2], p[i], p[i + 1], aspect);
  return len;
}

/** Ink a stroke costs: its path length, or DOT_INK for a one-point stroke. Eraser strokes cost nothing. */
export function strokeInk(stroke: Stroke, aspect: number): number {
  if (stroke.erase) return 0;
  return pointCount(stroke) <= 1 ? RULES.DOT_INK : strokeLength(stroke, aspect);
}

/** Sum of a stroke's dt values: its raw duration in ms. */
export function strokeDuration(stroke: Stroke): number {
  const p = stroke.pts;
  let ms = 0;
  for (let i = 5; i < p.length; i += 3) ms += p[i];
  return ms;
}

/** Distance in u from point i to the segment a–b of the same stroke. */
function distToSegment(p: number[], i: number, a: number, b: number, aspect: number): number {
  const ax = p[a * 3];
  const ay = p[a * 3 + 1] / aspect;
  const bx = p[b * 3];
  const by = p[b * 3 + 1] / aspect;
  const px = p[i * 3];
  const py = p[i * 3 + 1] / aspect;
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / l2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const ex = ax + t * dx - px;
  const ey = ay + t * dy - py;
  return Math.sqrt(ex * ex + ey * ey);
}

/** Indices of the points Ramer–Douglas–Peucker keeps (explicit stack, no recursion). Always includes 0 and n-1. */
export function rdpKeep(pts: number[], aspect: number, epsilon: number): number[] {
  const n = Math.floor(pts.length / 3);
  if (n <= 2) return n === 2 ? [0, 1] : n === 1 ? [0] : [];
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: number[] = [0, n - 1];
  while (stack.length > 0) {
    const b = stack.pop() as number;
    const a = stack.pop() as number;
    let worst = -1;
    let worstDist = epsilon;
    for (let i = a + 1; i < b; i++) {
      const d = distToSegment(pts, i, a, b, aspect);
      if (d > worstDist) {
        worstDist = d;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push(a, worst, worst, b);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(i);
  return out;
}

/**
 * Every stroke is drawn as a curve that passes halfway between its points, so a corner between two long straight
 * runs would be rounded off once the points beside it are gone. Where the curve would leave the kept line by more
 * than twice epsilon, the original neighbours of that corner stay too and the corner keeps its shape.
 */
function keepCorners(pts: number[], aspect: number, epsilon: number, keep: number[]): number[] {
  const out = new Set(keep);
  for (let k = 1; k < keep.length - 1; k++) {
    const [a, c, b] = [keep[k - 1], keep[k], keep[k + 1]];
    if (c - a < 2 && b - c < 2) continue;
    // The curve's middle: c + (a - 2c + b) / 8. Put it in a small array so the segment distance can be reused.
    const probe: number[] = [];
    for (const i of [a, c, b]) probe.push(pts[i * 3], pts[i * 3 + 1], 0);
    probe.push(pts[c * 3] + (pts[a * 3] - 2 * pts[c * 3] + pts[b * 3]) / 8);
    probe.push(pts[c * 3 + 1] + (pts[a * 3 + 1] - 2 * pts[c * 3 + 1] + pts[b * 3 + 1]) / 8, 0);
    if (Math.min(distToSegment(probe, 3, 0, 1, aspect), distToSegment(probe, 3, 1, 2, aspect)) > epsilon * 2) {
      out.add(c - 1);
      out.add(c + 1);
    }
  }
  return out.size === keep.length ? keep : [...out].sort((x, y) => x - y);
}

/** One stroke simplified. The dt of every removed point moves to the next kept point, so duration is unchanged. */
export function simplifyStroke(stroke: Stroke, aspect: number, epsilon: number): Stroke {
  const n = pointCount(stroke);
  if (n <= 2 || !(epsilon > 0)) return { ...stroke, pts: stroke.pts.slice(0, n * 3) };
  const keep = keepCorners(stroke.pts, aspect, epsilon, rdpKeep(stroke.pts, aspect, epsilon));
  const src = stroke.pts;
  const pts: number[] = [];
  let carry = 0;
  let k = 0;
  for (let i = 0; i < n; i++) {
    carry += i === 0 ? 0 : src[i * 3 + 2];
    if (keep[k] === i) {
      pts.push(src[i * 3], src[i * 3 + 1], carry);
      carry = 0;
      k++;
    }
  }
  return { ...stroke, pts };
}

/** A sampled stroke: x, y, time triples in quantised coordinates (fractional), time in ms from the stroke start. */
export type Polyline = number[];

/**
 * The kit's one curve, sampled as a polyline with steps of at most `step` page units.
 * One point: that point. Two points: a line. Three or more: p0 → mid(p0,p1), then for each interior point a
 * quadratic with that point as control ending at the next midpoint, then a line to the last point.
 * `times` (one per point, non-decreasing, ms from stroke start) defaults to the cumulative dt; midpoints get the
 * mean of their two points' times and samples in between are interpolated along arc length, so drawing a prefix
 * of the polyline is an exact prefix of the finished stroke.
 */
export function flattenStroke(stroke: Stroke, aspect: number, step: number = RULES.FLATTEN_STEP, times?: number[]): Polyline {
  const p = stroke.pts;
  const n = pointCount(stroke);
  const out: Polyline = [];
  if (n === 0) return out;
  let tt = times;
  if (!tt) {
    tt = new Array<number>(n);
    let acc = 0;
    for (let i = 0; i < n; i++) {
      acc += i === 0 ? 0 : p[i * 3 + 2];
      tt[i] = acc;
    }
  }
  const s = step > 0 ? step : RULES.FLATTEN_STEP;
  out.push(p[0], p[1], tt[0]);
  if (n === 1) return out;

  const line = (x0: number, y0: number, t0: number, x1: number, y1: number, t1: number): void => {
    const len = distU(x0, y0, x1, y1, aspect);
    const parts = Math.max(1, Math.ceil(len / s));
    for (let k = 1; k <= parts; k++) {
      const f = k / parts;
      out.push(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, t0 + (t1 - t0) * f);
    }
  };
  if (n === 2) {
    line(p[0], p[1], tt[0], p[3], p[4], tt[1]);
    return out;
  }

  let mx = (p[0] + p[3]) / 2;
  let my = (p[1] + p[4]) / 2;
  let mt = (tt[0] + tt[1]) / 2;
  line(p[0], p[1], tt[0], mx, my, mt);
  for (let i = 1; i < n - 1; i++) {
    const cx = p[i * 3];
    const cy = p[i * 3 + 1];
    const nx = (cx + p[i * 3 + 3]) / 2;
    const ny = (cy + p[i * 3 + 4]) / 2;
    const nt = (tt[i] + tt[i + 1]) / 2;
    // |B'(t)| <= 2 * max(|c - m0|, |m1 - c|), so this many uniform parameter steps keep every chord <= step.
    const reach = Math.max(distU(mx, my, cx, cy, aspect), distU(cx, cy, nx, ny, aspect));
    const parts = Math.max(1, Math.ceil((2 * reach) / s));
    const first = out.length;
    let px = mx;
    let py = my;
    let total = 0;
    for (let k = 1; k <= parts; k++) {
      const f = k / parts;
      const g = 1 - f;
      const x = g * g * mx + 2 * g * f * cx + f * f * nx;
      const y = g * g * my + 2 * g * f * cy + f * f * ny;
      total += distU(px, py, x, y, aspect);
      out.push(x, y, total); // arc length for now; turned into time just below
      px = x;
      py = y;
    }
    for (let j = first + 2; j < out.length; j += 3) out[j] = total > 0 ? mt + ((nt - mt) * out[j]) / total : nt;
    mx = nx;
    my = ny;
    mt = nt;
  }
  line(mx, my, mt, p[(n - 1) * 3], p[(n - 1) * 3 + 1], tt[n - 1]);
  return out;
}

/**
 * How many samples of `flattenStroke(stroke, aspect)` stay as they are when more points are added: everything up
 * to the last midpoint. The final straight piece turns into a curve with the next point.
 */
export function settledSamples(stroke: Stroke, aspect: number, line: Polyline): number {
  const p = stroke.pts;
  const n = pointCount(stroke);
  if (n <= 2) return Math.min(1, n);
  const i = n * 3 - 3;
  const half = distU((p[i - 3] + p[i]) / 2, (p[i - 2] + p[i + 1]) / 2, p[i], p[i + 1], aspect);
  return line.length / 3 - Math.max(1, Math.ceil(half / RULES.FLATTEN_STEP));
}

/** Total number of points in a list of strokes. */
export function strokePoints(strokes: readonly Stroke[]): number {
  let n = 0;
  for (const s of strokes) n += pointCount(s);
  return n;
}

/** Total number of points in a drawing. */
export function totalPoints(d: Drawing): number {
  return strokePoints(d.strokes);
}

/** True when a new quantised point is far enough from the previous one to be kept. */
export function farEnough(x1: number, y1: number, x2: number, y2: number, aspect: number): boolean {
  return distU(x1, y1, x2, y2, aspect) >= LIMITS.MIN_DIST;
}

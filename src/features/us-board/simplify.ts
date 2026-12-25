// Ramer–Douglas–Peucker, iterative so a 4,000-point scribble cannot overflow the stack (spec 4.6 step 4).
import type { Pt } from './types';

export const MAX_POINTS = 200;
export const RAW_CAP = 4000;
const EPSILON = 1.5;
const GROWTH = 1.6;
const ROUNDS = 8;

/** Squared distance from p to the segment a–b (not the endless line: strokes double back). */
function segDist2(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  const ex = p.x - (a.x + t * dx);
  const ey = p.y - (a.y + t * dy);
  return ex * ex + ey * ey;
}

export function rdp(points: readonly Pt[], epsilon: number): Pt[] {
  if (points.length <= 2) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const limit = epsilon * epsilon;
  const stack: [number, number][] = [[0, points.length - 1]];
  for (let span = stack.pop(); span; span = stack.pop()) {
    const [from, to] = span;
    let worst = limit;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const d = segDist2(points[i], points[from], points[to]);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at < 0) continue;
    keep[at] = 1;
    stack.push([from, at], [at, to]);
  }
  return points.filter((_, i) => keep[i] === 1);
}

/** At most 200 points: a coarser line each round, then an even pick as the last resort. */
export function simplifyStroke(points: readonly Pt[]): Pt[] {
  let epsilon = EPSILON;
  let out = rdp(points, epsilon);
  for (let round = 0; round < ROUNDS && out.length > MAX_POINTS; round++) {
    epsilon *= GROWTH;
    out = rdp(points, epsilon);
  }
  if (out.length <= MAX_POINTS) return out;
  const last = out.length - 1;
  return Array.from({ length: MAX_POINTS }, (_, i) => out[Math.round((i * last) / (MAX_POINTS - 1))]);
}

// Canvas Kit — drawing rules. All enforcement happens on the drawer's phone, through these pure functions.
import { LIMITS, Q_MAX, RULES } from './constants';
import { inkUsed } from './drawing';
import { clampInt, distU, pointCount, strokeDuration, strokeLength, totalPoints } from './geometry';
import type { Allowance, DrawConstraints, Drawing, PadLimit, Stroke, Violation } from './types';

/** Allowed palette indices in toolbar order: the constraint's list (deduplicated, valid), or all eight. */
export function allowedColors(c?: DrawConstraints): number[] {
  if (!c?.colors) return [0, 1, 2, 3, 4, 5, 6, 7];
  const out = [...new Set(c.colors.filter((i) => Number.isInteger(i) && i >= 0 && i <= 7))];
  return out.length > 0 ? out : [0];
}

/** Allowed width indices: the constraint's list (deduplicated, valid), or all three. */
export function allowedWidths(c?: DrawConstraints): number[] {
  if (!c?.widths) return [0, 1, 2];
  const out = [...new Set(c.widths.filter((i) => Number.isInteger(i) && i >= 0 && i <= 2))];
  return out.length > 0 ? out : [0];
}

/** Undo and Clear are available unless the rules say `undo: false`. */
export function undoAllowed(c?: DrawConstraints): boolean {
  return c?.undo !== false;
}

/** The eraser is unavailable whenever a stroke, lift or ink limit is set. */
export function eraserAllowed(c?: DrawConstraints): boolean {
  return !c || (c.maxStrokes === undefined && !c.noLift && c.inkBudget === undefined);
}

/** Strokes the rules allow on the page at once, or undefined when unlimited. */
export function strokeCap(c?: DrawConstraints): number | undefined {
  if (!c) return undefined;
  const max = c.maxStrokes === undefined ? undefined : Math.max(0, Math.floor(c.maxStrokes));
  if (c.noLift) return max === undefined ? 1 : Math.min(1, max);
  return max;
}

// Memo so the pad pays O(1) per point; values are pure functions of the (immutable) drawing.
const inkMemo = new WeakMap<Drawing, number>();
function inkOf(d: Drawing): number {
  let v = inkMemo.get(d);
  if (v === undefined) {
    v = inkUsed(d);
    inkMemo.set(d, v);
  }
  return v;
}
const pointsMemo = new WeakMap<Drawing, number>();
function pointsOf(d: Drawing): number {
  let v = pointsMemo.get(d);
  if (v === undefined) {
    v = totalPoints(d);
    pointsMemo.set(d, v);
  }
  return v;
}
// Running totals of the stroke in progress, trusted only while its point count still matches.
const activeMemo = new WeakMap<Stroke, { n: number; ms: number; len: number }>();
function activeTotals(active: Stroke, aspect: number): { n: number; ms: number; len: number } {
  const n = pointCount(active);
  let m = activeMemo.get(active);
  if (!m || m.n !== n) {
    m = { n, ms: strokeDuration(active), len: strokeLength(active, aspect) };
    activeMemo.set(active, m);
  }
  return m;
}

/** What is left of each limit. An absent key means that limit is not set. */
export function allowance(d: Drawing, c: DrawConstraints | undefined, clockMs: number): Allowance {
  const out: Allowance = {};
  if (!c) return out;
  const cap = strokeCap(c);
  if (cap !== undefined) out.strokes = Math.max(0, cap - d.strokes.length);
  if (c.maxMs !== undefined) out.ms = Math.max(0, c.maxMs - Math.max(0, clockMs));
  if (c.inkBudget !== undefined) out.ink = Math.max(0, c.inkBudget - inkOf(d));
  return out;
}

/**
 * May a new stroke start now? Returns the limit that refuses it, or null. Time locks the pad outright and is
 * checked first; then the one-line rule, the stroke cap, the ink budget (a stroke needs at least a dot's worth
 * of ink, 12 u) and the page's hard size caps.
 */
export function canStartStroke(d: Drawing, c: DrawConstraints | undefined, clockMs: number): PadLimit | null {
  if (c) {
    if (c.maxMs !== undefined && clockMs >= c.maxMs) return 'time';
    if (c.noLift && d.strokes.length >= 1) return 'lift';
    const cap = strokeCap(c);
    if (cap !== undefined && d.strokes.length >= cap) return c.noLift ? 'lift' : 'strokes';
    if (c.inkBudget !== undefined && c.inkBudget - inkOf(d) < RULES.DOT_INK) return 'ink';
  }
  if (d.strokes.length >= LIMITS.MAX_STROKES || pointsOf(d) >= LIMITS.MAX_POINTS) return 'full';
  return null;
}

export interface Admission {
  accepted: boolean;
  ended: PadLimit | null;
}

/**
 * The full rule, with the one switch the pad needs: `final` keeps a last point that differs from the previous
 * kept point even when it is closer than MIN_DIST.
 */
export function admit(
  d: Drawing, active: Stroke, x: number, y: number, clockMs: number, c?: DrawConstraints, final = false,
): Admission {
  const px = clampInt(x, 0, Q_MAX);
  const py = clampInt(y, 0, Q_MAX);
  if (c?.maxMs !== undefined && clockMs >= c.maxMs) return { accepted: false, ended: 'time' };

  const pts = active.pts;
  if (pts.length < 3) {
    const refused = canStartStroke(d, c, clockMs);
    if (refused) return { accepted: false, ended: refused };
    pts.length = 0;
    pts.push(px, py, 0);
    activeMemo.set(active, { n: 1, ms: 0, len: 0 });
    return { accepted: true, ended: null };
  }

  const totals = activeTotals(active, d.aspect);
  const n = totals.n;
  if (n >= LIMITS.MAX_POINTS_PER_STROKE || pointsOf(d) + n >= LIMITS.MAX_POINTS) return { accepted: false, ended: 'full' };
  const lx = pts[n * 3 - 3];
  const ly = pts[n * 3 - 2];
  const seg = distU(lx, ly, px, py, d.aspect);
  if (final ? seg === 0 : seg < LIMITS.MIN_DIST) return { accepted: false, ended: null };

  // A point's time is stroke.t plus the dt before it; a pause longer than DT_MAX is caught up by later points.
  let dt = clampInt(clockMs - (active.t + totals.ms), 0, LIMITS.DT_MAX);
  let nx = px;
  let ny = py;
  let ended: PadLimit | null = null;

  if (c?.inkBudget !== undefined && !active.erase) {
    const left = c.inkBudget - inkOf(d) - totals.len;
    if (seg >= left) {
      // Cut exactly where the ink runs out: shorten the last segment, scale its dt by the same fraction.
      const f = left > 0 ? left / seg : 0;
      nx = clampInt(lx + (px - lx) * f, 0, Q_MAX);
      ny = clampInt(ly + (py - ly) * f, 0, Q_MAX);
      dt = Math.round(dt * f);
      ended = 'ink';
      if (nx === lx && ny === ly) return { accepted: false, ended };
    }
  }

  pts.push(nx, ny, dt);
  const len = totals.len + distU(lx, ly, nx, ny, d.aspect);
  activeMemo.set(active, { n: n + 1, ms: totals.ms + dt, len });
  if (!ended && (n + 1 >= LIMITS.MAX_POINTS_PER_STROKE || pointsOf(d) + n + 1 >= LIMITS.MAX_POINTS)) ended = 'full';
  return { accepted: true, ended };
}

/**
 * Appends one quantised point to `active` (mutating active.pts) if the rules allow it. `ended` names the limit
 * that closed the stroke, if any. `active.t` must already hold the clock at pointer-down; the point's dt is
 * worked out from `clockMs`. Deterministic.
 */
export function admitPoint(
  d: Drawing, active: Stroke, x: number, y: number, clockMs: number, c?: DrawConstraints,
): { accepted: boolean; ended: PadLimit | null } {
  return admit(d, active, x, y, clockMs, c, false);
}

/**
 * An accidental touch: under 12 u and under 150 ms. The pad discards it silently when a slip would cost the
 * drawer something they cannot get back (one-line rule, or a stroke cap without undo).
 */
export function isAccidentalTouch(stroke: Stroke, aspect: number, c?: DrawConstraints): boolean {
  if (!c) return false;
  if (!(c.noLift || (c.maxStrokes !== undefined && c.undo === false))) return false;
  return strokeLength(stroke, aspect) < RULES.ACCIDENT_DIST && strokeDuration(stroke) < RULES.ACCIDENT_MS;
}

const ORDER: Violation[] = ['strokes', 'lift', 'ink', 'time', 'color', 'width', 'eraser', 'full'];

/** Everything a finished drawing breaks, in a fixed order; empty when it is legal. */
export function violations(d: Drawing, c: DrawConstraints): Violation[] {
  const found = new Set<Violation>();
  const count = d.strokes.length;
  if (c.maxStrokes !== undefined && count > Math.max(0, Math.floor(c.maxStrokes))) found.add('strokes');
  if (c.noLift && count > 1) found.add('lift');
  if (c.inkBudget !== undefined && inkUsed(d) > c.inkBudget + RULES.INK_TOLERANCE) found.add('ink');
  if (c.maxMs !== undefined) {
    for (const s of d.strokes) {
      if (s.t + strokeDuration(s) > c.maxMs + RULES.TIME_TOLERANCE) {
        found.add('time');
        break;
      }
    }
  }
  if (c.colors) {
    const ok = allowedColors(c);
    if (d.strokes.some((s) => !s.erase && !ok.includes(s.color))) found.add('color');
  }
  if (c.widths) {
    const ok = allowedWidths(c);
    if (d.strokes.some((s) => !ok.includes(s.width))) found.add('width');
  }
  if (!eraserAllowed(c) && d.strokes.some((s) => s.erase)) found.add('eraser');
  if (count > LIMITS.MAX_STROKES || totalPoints(d) > LIMITS.MAX_POINTS) found.add('full');
  return ORDER.filter((v) => found.has(v));
}

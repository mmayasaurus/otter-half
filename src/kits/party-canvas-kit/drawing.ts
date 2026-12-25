// Canvas Kit — the Drawing value: construction, canonical form, facts, default text alternative, simplify.
import { LIMITS, PALETTE_NAMES, Q_MAX } from './constants';
import { clampInt, pointCount, simplifyStroke, strokeDuration, strokeInk } from './geometry';
import type { Drawing, DrawingFacts, Stroke } from './types';

export function emptyDrawing(aspect?: 1 | 0.8): Drawing {
  return { v: 1, aspect: aspect ?? 1, strokes: [], ms: 0 };
}

/** True when the page shows no ink: no non-erase stroke. */
export function isBlank(d: Drawing): boolean {
  for (const s of d.strokes) if (!s.erase) return false;
  return true;
}

function toInt(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function normalizeStroke(s: Stroke): Stroke | null {
  if (!s || typeof s !== 'object' || !Array.isArray(s.pts)) return null;
  const n = Math.floor(s.pts.length / 3);
  if (n < 1) return null;
  const pts = new Array<number>(n * 3);
  for (let i = 0; i < n; i++) {
    pts[i * 3] = clampInt(Number(s.pts[i * 3]), 0, Q_MAX);
    pts[i * 3 + 1] = clampInt(Number(s.pts[i * 3 + 1]), 0, Q_MAX);
    pts[i * 3 + 2] = i === 0 ? 0 : clampInt(Number(s.pts[i * 3 + 2]), 0, LIMITS.DT_MAX);
  }
  const out: Stroke = {
    color: clampInt(Number(s.color), 0, 7),
    width: clampInt(Number(s.width), 0, 2),
    t: Math.max(0, toInt(s.t)),
    pts,
  };
  if (s.erase === true) out.erase = true;
  return out;
}

/**
 * Canonical form: integers, coordinates clamped to 0..1023, first dt 0, dt clamped to 0..DT_MAX, strokes
 * stable-sorted by t, erase key removed when false, erase strokes before the first ink stroke dropped,
 * ms raised to at least the end of the last stroke. Never mutates its input.
 * Throws a TypeError when the value is not a version 1 drawing at all.
 */
export function normalizeDrawing(d: Drawing): Drawing {
  if (!d || typeof d !== 'object' || d.v !== 1 || !Array.isArray(d.strokes)) {
    throw new TypeError('Not a version 1 drawing');
  }
  const strokes: Stroke[] = [];
  for (const raw of d.strokes) {
    const s = normalizeStroke(raw);
    if (s) strokes.push(s);
  }
  // Array.prototype.sort is stable; equal t keeps array (paint) order.
  strokes.sort((a, b) => a.t - b.t);
  let firstInk = 0;
  while (firstInk < strokes.length && strokes[firstInk].erase) firstInk++;
  const kept = firstInk > 0 ? strokes.slice(firstInk) : strokes;
  let end = 0;
  for (const s of kept) end = Math.max(end, s.t + strokeDuration(s));
  return { v: 1, aspect: d.aspect === 0.8 ? 0.8 : 1, strokes: kept, ms: Math.max(Math.max(0, toInt(d.ms)), end) };
}

/** Total ink on the page in page units; eraser strokes excluded, a dot costs 12. */
export function inkUsed(d: Drawing): number {
  let ink = 0;
  for (const s of d.strokes) ink += strokeInk(s, d.aspect);
  return ink;
}

export function drawingFacts(d: Drawing): DrawingFacts {
  const colors: number[] = [];
  let points = 0;
  for (const s of d.strokes) {
    points += pointCount(s);
    if (!s.erase && !colors.includes(s.color)) colors.push(s.color);
  }
  return {
    blank: isBlank(d),
    seconds: Math.round(d.ms / 1000),
    strokes: d.strokes.length,
    points,
    colors,
    ink: inkUsed(d),
  };
}

function listWords(words: string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** "A doodle by Sam: 17 lines in 42 seconds, in Ink, Coral and Kelp."  Blank: "A blank page." */
export function defaultAlt(d: Drawing, byName?: string): string {
  const f = drawingFacts(d);
  if (f.blank) return 'A blank page.';
  const lines = d.strokes.reduce((n, s) => n + (s.erase ? 0 : 1), 0);
  const who = byName && byName.trim() ? `A doodle by ${byName.trim()}` : 'A doodle';
  const count = `${lines} ${lines === 1 ? 'line' : 'lines'}`;
  const time = f.seconds >= 1 ? ` in ${f.seconds} ${f.seconds === 1 ? 'second' : 'seconds'}` : '';
  const names = f.colors.map((c) => PALETTE_NAMES[c] ?? PALETTE_NAMES[0]);
  return `${who}: ${count}${time}, in ${listWords(names)}.`;
}

/** Ramer–Douglas–Peucker per stroke in page units. Returns a new drawing; epsilon <= 0 only normalises. */
export function simplify(d: Drawing, epsilon: number = LIMITS.COMMIT_EPSILON): Drawing {
  const base = normalizeDrawing(d);
  if (!(epsilon > 0)) return base;
  return { ...base, strokes: base.strokes.map((s) => simplifyStroke(s, base.aspect, epsilon)) };
}

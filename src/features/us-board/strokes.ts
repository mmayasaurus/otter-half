// What a doodle's ink documents mean: order, cap, undo, clear, "you both drew today" (spec 4.7, 4.8).
import type { InkRow, StrokeRow } from './types';

export const STROKE_CAP = 300;
export const ROOM_CHIP_FROM = 270;
export const DOC_CAP = 900;

const byId = (a: InkRow, b: InkRow): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const isClear = (row: InkRow): boolean => 'k' in row && row.k === 'clear';
export const isStroke = (row: InkRow): row is StrokeRow => !isClear(row);

/** Sorted copy; ids are time-sortable, so a stroke drawn offline slots in where it was drawn. */
const ordered = (rows: readonly InkRow[]): InkRow[] => [...rows].sort(byId);

function lastClear(sorted: readonly InkRow[]): number {
  for (let i = sorted.length - 1; i >= 0; i--) if (!sorted[i].h && isClear(sorted[i])) return i;
  return -1;
}

/** The strokes to paint, bottom to top. */
export function visible(rows: readonly InkRow[]): StrokeRow[] {
  const sorted = ordered(rows);
  return sorted.slice(lastClear(sorted) + 1).filter((r): r is StrokeRow => !r.h && isStroke(r));
}

export function roomLeft(rows: readonly InkRow[]): number {
  if (rows.length >= DOC_CAP) return 0;
  return Math.max(0, Math.min(STROKE_CAP - visible(rows).length, DOC_CAP - rows.length));
}

/** My newest stroke or clear that still counts, or null. */
export function undoTarget(rows: readonly InkRow[], me: string): string | null {
  const sorted = ordered(rows);
  const from = Math.max(0, lastClear(sorted));
  for (let i = sorted.length - 1; i >= from; i--) if (!sorted[i].h && sorted[i].by === me) return sorted[i].id;
  return null;
}

const isInk = (s: StrokeRow): boolean => s.pen !== 'eraser';

export function hasInk(rows: readonly InkRow[]): boolean {
  return visible(rows).some(isInk);
}

/** Any document at all, painted or not. */
export const hasInkRow = (rows: readonly unknown[]): boolean => rows.length > 0;

export function hasInkBy(rows: readonly InkRow[], member: string): boolean {
  return visible(rows).some((s) => isInk(s) && s.by === member);
}

export function bothDrewToday(rows: readonly InkRow[], me: string, partner: string | null | undefined, today: string, dayOf: (at: number) => string): boolean {
  if (!partner) return false;
  const now = visible(rows).filter((s) => isInk(s) && dayOf(s.at) === today);
  return now.some((s) => s.by === me) && now.some((s) => s.by === partner);
}

/** Changes whenever the picture does (used by the thumbnail cache). */
export function signature(rows: readonly InkRow[]): string {
  const strokes = visible(rows);
  return `${strokes.length}:${strokes.at(-1)?.id ?? ''}`;
}

/** Documents that can never be painted again: my hidden ones, and everything behind a clear, both past `before`. */
export function staleInk(rows: readonly InkRow[], me: string, before: number): string[] {
  const sorted = ordered(rows);
  const out = new Set(sorted.filter((r) => r.h && r.by === me && r.at < before).map((r) => r.id));
  let clear = -1;
  sorted.forEach((r, i) => {
    if (!r.h && isClear(r) && r.at < before) clear = i;
  });
  // The marker goes last, so a half-finished tidy never brings old ink back.
  for (let i = 0; i <= clear; i++) {
    out.delete(sorted[i].id);
    out.add(sorted[i].id);
  }
  return [...out];
}

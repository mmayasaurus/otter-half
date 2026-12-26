// The reed bed: one reed per page, always the same one for the same page (spec 4.8), and the month grid. Pure.
import { rng } from '@/core/gamekit';
import type { LocalDay, PageKind } from '../types';
import { daysInMonth, weekdayOf } from './weeks';

export type ReedHead = 'cattail' | 'plume' | 'flower' | 'leaf';
export interface Reed { id: string; height: number; lean: number; jitter: number; head: ReedHead; phase: number }
export const REED_MAX = 40;
const HEADS: Record<PageKind, ReedHead> = { prompt: 'cattail', free: 'plume', one: 'flower', rinse: 'leaf' };

export function reedFor(pageId: string, kind: PageKind): Reed {
  const r = rng(pageId);
  return {
    id: pageId,
    height: r.int(40, 72),
    lean: r.int(-6, 6),
    jitter: r.int(-6, 6),
    head: HEADS[kind],
    phase: r.next(),
  };
}
/** The reeds of a month in the order they grew. Only the newest forty are drawn. */
export const reedsFor = (pages: readonly { id: string; kind: PageKind }[]): Reed[] =>
  [...pages].sort((a, b) => (a.id < b.id ? -1 : 1)).slice(-REED_MAX).map((p) => reedFor(p.id, p.kind));

/** Where reed `i` of `n` stands across a bed `width` wide. */
export function reedX(i: number, n: number, jitter: number, width: number): number {
  const margin = 16;
  const x = n === 1 ? width * 0.32 : margin + ((width - 2 * margin) * (i + 0.5)) / n;
  return Math.min(width - margin, Math.max(margin, x + jitter));
}

/** The days of a month in rows of seven, starting on `first` (0 = Sunday). null = a cell outside the month. */
export function monthGrid(month: string, first: number): (LocalDay | null)[][] {
  const lead = (weekdayOf(`${month}-01`) - first + 7) % 7;
  const cells: (LocalDay | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth(month); d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

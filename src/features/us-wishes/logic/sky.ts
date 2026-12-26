// Where the stars are (spec 5.6, 8). Derived from ids and order, so both phones draw the same sky.
import { rng } from '@/core/gamekit';

export interface Star { x: number; y: number; size: number; phase: number }

/** In parts of the sky (0…1), clear of the water at the bottom. */
export function starOf(id: string): Star {
  const r = rng(`star.${id}`);
  return { x: r.range(0.05, 0.95), y: r.range(0.08, 0.66), size: r.range(0.8, 1.25), phase: r.next() };
}

export interface Point { x: number; y: number }
const PER_ROW = 5;

/** The constellation: date order, winding from side to side, a few stars a row, each nudged by its own id. */
export function constellation(ids: readonly string[], width: number, rowHeight = 96): { points: Point[]; height: number } {
  const rows = Math.max(1, Math.ceil(ids.length / PER_ROW));
  const margin = 34;
  const points = ids.map((id, i) => {
    const row = Math.floor(i / PER_ROW);
    const inRow = Math.min(PER_ROW, ids.length - row * PER_ROW);
    const step = (width - margin * 2) / (Math.min(PER_ROW, Math.max(inRow, rows > 1 ? PER_ROW : inRow)));
    const col = (i % PER_ROW) + 0.5;
    const along = row % 2 === 0 ? col : PER_ROW - col;
    const x = rows === 1 ? margin + step * col : margin + step * along;
    const r = rng(`made.${id}`);
    return { x: x + r.range(-0.18, 0.18) * step, y: row * rowHeight + rowHeight / 2 + r.range(-0.28, 0.28) * rowHeight };
  });
  return { points, height: rows * rowHeight };
}

export const lineThrough = (points: readonly Point[]): string => points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

const NAMED_AT = [50, 25, 10, 5];
/** The 5th, 10th, 25th and 50th done dream each give the constellation a name. */
export function constellationName(count: number, names: readonly string[]): string | null {
  const at = NAMED_AT.find((n) => count >= n);
  if (at === undefined) return null;
  return names.length ? rng(`constellation.${at}`).pick(names) : null;
}

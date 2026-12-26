// R4: the backgammon board, and where a checker of a stack stands on any board (spec 4.4, 4.5).
import type { Cell, CellId, Geometry, MarkKind } from '../types';

const column = (c: number): number => 50 + 100 * c;

/** 24 points, the bar and two trays. Both partners see their home at the bottom right. */
export function pointsBoard(): Geometry {
  const width = 1300;
  const height = 1280;
  const cells: Cell[] = [];
  for (let id = 0; id < 24; id++) {
    const bottom = id < 12;
    const col = id < 6 ? 12 - id : id < 12 ? 11 - id : id < 18 ? id - 12 : id - 11;
    cells.push({ id, x: column(col), y: bottom ? 950 : 330, r: 46, w: 100, h: 560, shape: 'triangle', label: `point ${id + 1}`, ...(id % 2 ? { alt: true } : {}) });
  }
  cells.push({ id: 24, x: 650, y: 800, r: 46, w: 100, h: 200, shape: 'circle', label: 'bar' });
  cells.push({ id: 25, x: 650, y: 480, r: 46, w: 100, h: 200, shape: 'circle', label: 'bar' });
  cells.push({ id: 26, x: 650, y: 1240, r: 34, w: width, h: 80, shape: 'circle', label: 'tray' });
  cells.push({ id: 27, x: 650, y: 40, r: 34, w: width, h: 80, shape: 'circle', label: 'tray' });
  const neighbours = (id: CellId): CellId[] => (id >= 0 && id < 24 ? [id + 1, id - 1].filter((n) => n >= 0 && n < 24) : []);
  return {
    kind: 'points', width, height, cells, neighbours, flipMode: 'mirror-y',
    lines: [[600, 80, 600, 1200], [700, 80, 700, 1200], [0, 80, width, 80], [0, 1200, width, 1200]],
  };
}

const TALL = 5;

/** Offset of checker `i` (0 = bottom) in a stack of `m`, and the numeral it carries. */
export function stackSpot(cell: Cell, i: number, m: number, atBottom: boolean): { dx: number; dy: number; numeral: string | null } {
  if (cell.shape === 'triangle') {
    const step = m <= TALL ? 92 : 368 / (m - 1);
    const fromBase = 250 - 50 - step * i;
    return { dx: 0, dy: atBottom ? fromBase : -fromBase, numeral: m > TALL && i === m - 1 ? String(m) : null };
  }
  if ((cell.w ?? 0) > 1000) return { dx: (i - (m - 1) / 2) * 76, dy: 0, numeral: null };
  const k = i - (m - 1) / 2;
  return { dx: 14 * k, dy: -14 * k, numeral: null };
}

/** Marks on a point belong to its outermost checker, or to the place where the next one would stand. */
export function markSpot(kind: MarkKind, cell: Cell, height: number, atBottom: boolean): readonly [number, number] {
  const next = height === 0 || kind === 'legal' || kind === 'ghost' || kind === 'last-from';
  const { dx, dy } = next ? stackSpot(cell, height, height + 1, atBottom) : stackSpot(cell, height - 1, height, atBottom);
  // On a tall stack the top checker carries the count, so the last-move diamond stands on the open board just beyond it.
  const clear = kind === 'last-to' && height > TALL ? (atBottom ? -66 : 66) : 0;
  return [dx, dy + clear];
}

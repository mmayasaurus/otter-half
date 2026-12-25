// Layout templates: holes, sand and barnacles. Everything mirrors left to right (spec 6.2).
import { SG_COLS, SG_ROWS } from '../constants';

const cell = (col: number, row: number): number => row * SG_COLS + col;
/** A cell and its mirror image; the middle column mirrors onto itself. */
export const mirrored = (col: number, row: number): number[] =>
  col === 3 ? [cell(3, row)] : [cell(Math.min(col, 6 - col), row), cell(Math.max(col, 6 - col), row)];

const holes = (...spots: Array<[number, number]>): readonly number[] =>
  Object.freeze([...new Set(spots.flatMap(([col, row]) => mirrored(col, row)))].sort((a, b) => a - b));

export const HOLE_TEMPLATES: Readonly<Record<string, readonly number[]>> = Object.freeze({
  open: holes(),
  corners: holes([0, 0], [0, 7]),
  shoulders: holes([0, 0], [1, 0], [0, 1]),
  waist: holes([0, 3], [0, 4]),
  islet: holes([3, 3], [3, 4]),
  'twin-islets': holes([1, 3], [1, 4]),
  keel: holes([0, 7], [1, 7], [0, 6]),
  chimney: holes([3, 0], [3, 1]),
  crown: holes([1, 0], [3, 0]),
  lantern: holes([0, 0], [0, 7], [3, 3], [3, 4]),
});
export const SHAPED_TEMPLATES: readonly string[] = Object.keys(HOLE_TEMPLATES).filter((name) => name !== 'open');

function where(test: (col: number, row: number) => boolean): number[] {
  const out: number[] = [];
  for (let row = 0; row < SG_ROWS; row++) for (let col = 0; col < SG_COLS; col++) if (test(col, row)) out.push(cell(col, row));
  return out;
}

export const SAND_PATTERNS = {
  /** The bottom k rows. */
  floor: (k: number): number[] => where((_, row) => row >= SG_ROWS - k),
  /** The outer ring. */
  frame: (): number[] => where((col, row) => col === 0 || col === 6 || row === 0 || row === 7),
  /** A centred 3 x 4 block. */
  pool: (): number[] => where((col, row) => col >= 2 && col <= 4 && row >= 2 && row <= 5),
  /** Columns 1, 3 and 5. */
  stripes: (): number[] => where((col) => col % 2 === 1),
  checker: (): number[] => where((col, row) => (col + row) % 2 === 1),
  /** n mirrored pairs, picked by the caller's generator. */
  scatter: (n: number, int: (max: number) => number): number[] => {
    const spots = where((col) => col < 3);
    const out: number[] = [];
    for (let k = 0; k < n && spots.length > 0; k++) {
      const i = spots.splice(int(spots.length), 1)[0];
      out.push(...mirrored(i % SG_COLS, Math.floor(i / SG_COLS)));
    }
    return out.sort((a, b) => a - b);
  },
} as const;

export const BARNACLE_PATTERNS = {
  /** A row of barnacles with a gap in the middle (1) or two gaps (2). */
  wall: (row: number, gap: 1 | 2): number[] =>
    where((col, r) => r === row && (gap === 1 ? col !== 3 : col !== 1 && col !== 5)),
  /** Mirrored pairs at the given spots (col 0 to 2). */
  pairs: (spots: ReadonlyArray<readonly [number, number]>): number[] => spots.flatMap(([col, row]) => mirrored(col, row)),
  /** A row of three directly above the centred sand pool. */
  cap: (): number[] => [cell(2, 1), cell(3, 1), cell(4, 1)],
  /** Two short vertical stacks at columns 1 and 5. */
  posts: (top: number, height: number): number[] => where((col, row) => (col === 1 || col === 5) && row >= top && row < top + height),
} as const;

/** Orders sand cells from the middle of their pattern outwards, keeping mirror images together. */
export function innermostFirst(cells: readonly number[]): number[] {
  const rows = cells.map((i) => Math.floor(i / SG_COLS));
  const mid = (Math.min(...rows) + Math.max(...rows)) / 2;
  const distance = (i: number): number => Math.abs((i % SG_COLS) - 3) + Math.abs(Math.floor(i / SG_COLS) - mid);
  return cells.slice().sort((a, b) => distance(a) - distance(b) || a - b);
}

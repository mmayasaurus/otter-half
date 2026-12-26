// The wall itself (spec 4.5, 4.6): every row is a pure function of (seed, row number, ramp).
import { rng } from '@/core/gamekit';
import { CELLS, COLS, HITS_MAX, KIND, ROWS, START_ROWS } from './constants';
import type { WallCells } from './sim';
import type { Ramp } from './types';

/** Clams per row within a tide of ten; the last list repeats for ever. */
const COUNTS = [
  [2, 3, 3, 3, 3, 3, 3, 4, 4, 4],
  [3, 3, 3, 3, 4, 4, 4, 4, 4, 5],
  [3, 3, 4, 4, 4, 4, 4, 5, 5, 5],
];
/** Rows of a tide that carry a bubble. */
const BUBBLES = [9, 8, 7];
const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export function baseHits(n: number, ramp: Ramp): number {
  return ramp === 'choppy'
    ? Math.floor((800 + 450 * n + 5 * n * n) / 400)
    : Math.floor((200 + 90 * n + n * n) / 100);
}

export function makeRow(seed: number, n: number, ramp: Ramp): WallCells {
  const tide = Math.floor((n - 1) / 10);
  const i = (n - 1) % 10;
  const root = rng(seed);
  const count = root.fork('tide-' + tide).shuffle(COUNTS[Math.min(tide, 2)]!)[i]!;
  const r = root.fork('row-' + n);
  const cols = r.shuffle([0, 1, 2, 3, 4, 5, 6]);
  const kinds = new Uint8Array(COLS);
  const hits = new Uint8Array(COLS);
  const base = baseHits(n, ramp);
  for (let k = 0; k < count; k++) {
    kinds[cols[k]!] = KIND.clam;
    hits[cols[k]!] = Math.max(1, Math.min(HITS_MAX, base + r.int(-1, 1)));
  }
  const old = r.int(1, 100) <= (n < 8 ? 0 : Math.min(30, 10 + n));
  if (old) hits[cols[0]!] = Math.min(HITS_MAX, base * 2); // an old clam
  if (root.fork('bub-' + tide).shuffle(TEN)[i]! < BUBBLES[Math.min(tide, 2)]!) kinds[cols[count]!] = KIND.bubble;
  const current = r.int(1, 100) <= 30; // always draw both numbers
  const side = r.int(0, 1);
  if (n >= 6 && current) kinds[cols[count + 1]!] = side === 1 ? KIND.right : KIND.left;
  return { kinds, hits };
}

/** Is this clam one of the old, twice as stubborn ones? Its row knows. */
export function isOldClam(fullHits: number, n: number, ramp: Ramp): boolean {
  return n >= 8 && fullHits === Math.min(HITS_MAX, baseHits(n, ramp) * 2) && fullHits > baseHits(n, ramp) + 1;
}

/** Everything steps down one row and row `n` arrives at the top. Bubbles and currents drift off in the shallows. */
export function advanceWall(wall: WallCells, seed: number, n: number, ramp: Ramp): WallCells & { ashore: boolean } {
  const kinds = new Uint8Array(CELLS);
  const hits = new Uint8Array(CELLS);
  kinds.set(wall.kinds.subarray(0, CELLS - COLS), COLS);
  hits.set(wall.hits.subarray(0, CELLS - COLS), COLS);
  const row = makeRow(seed, n, ramp);
  kinds.set(row.kinds, 0);
  hits.set(row.hits, 0);
  let ashore = false;
  for (let i = (ROWS - 1) * COLS; i < CELLS; i++) {
    if (kinds[i] === KIND.clam) ashore = true;
    else kinds[i] = KIND.empty;
  }
  return { kinds, hits, ashore };
}

/** Rows 1, 2 and 3 are already on the beach. */
export function startWall(seed: number, ramp: Ramp): WallCells {
  let wall: WallCells = { kinds: new Uint8Array(CELLS), hits: new Uint8Array(CELLS) };
  for (let n = 1; n <= START_ROWS; n++) wall = advanceWall(wall, seed, n, ramp);
  return { kinds: wall.kinds, hits: wall.hits };
}

/** What every clam on the field started with. The clam in field row r came with generated row `rowNo - r`. */
export function fullHits(seed: number, rowNo: number, ramp: Ramp): Uint8Array {
  const full = new Uint8Array(CELLS);
  for (let r = 0; r < ROWS && rowNo - r >= 1; r++) full.set(makeRow(seed, rowNo - r, ramp).hits, r * COLS);
  return full;
}

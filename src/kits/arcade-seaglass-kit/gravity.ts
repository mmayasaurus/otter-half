// Gravity within runs and the refill draw order (spec 4.9).
import { SG_COLS, SG_ROWS } from './constants';
import { type Bytes, glassByte, hasTile, isBarnacle, isHole, isOpenEmpty, isTangled, SAND_BITS, TILE_BITS } from './board';
import { lineThrough } from './matches';
import type { Stream } from './prng';

/**
 * Compacts every run of every column. A hole is passed through; a barnacle or a tangled tile ends the run
 * below it. Returns one entry per tile that changed cell, columns left to right, bottom up.
 */
export function compact(b: Bytes): Array<{ from: number; to: number }> {
  const falls: Array<{ from: number; to: number }> = [];
  const run: number[] = [];
  const flush = (): void => {
    let write = 0;
    for (let read = 0; read < run.length; read++) {
      const from = run[read];
      if (!hasTile(b[from])) continue;
      const to = run[write++];
      if (from !== to) {
        b[to] = (b[to] & SAND_BITS) | (b[from] & TILE_BITS);
        b[from] &= SAND_BITS;
        falls.push({ from, to });
      }
    }
    run.length = 0;
  };
  for (let col = 0; col < SG_COLS; col++) {
    for (let row = SG_ROWS - 1; row >= 0; row--) {
      const i = row * SG_COLS + col;
      const c = b[i];
      if (isHole(c)) continue;
      if (isBarnacle(c) || isTangled(c)) {
        flush();
        continue;
      }
      run.push(i);
    }
    flush();
  }
  return falls;
}

/** The colours that would not complete a line through `cell` if placed there now; all colours if none is safe. */
export function safeColours(b: Bytes, cell: number, glasses: number, tangled = false): number[] {
  const keep = b[cell];
  const out: number[] = [];
  for (let g = 0; g < glasses; g++) {
    b[cell] = (keep & SAND_BITS) | glassByte(g, 0, tangled);
    if (!lineThrough(b, cell)) out.push(g);
  }
  b[cell] = keep;
  if (out.length === 0) for (let g = 0; g < glasses; g++) out.push(g);
  return out;
}

/**
 * Draws new plain glass into every empty cell: columns 0 to 6, bottom row up, one draw per cell.
 * With `avoidLines` (the safety valve) a draw skips colours that would line up on entry.
 */
export function refill(b: Bytes, rng: Stream, glasses: number, avoidLines: boolean): { cells: number[]; glasses: number[] } {
  const cells: number[] = [];
  const drawn: number[] = [];
  for (let col = 0; col < SG_COLS; col++) {
    for (let row = SG_ROWS - 1; row >= 0; row--) {
      const i = row * SG_COLS + col;
      if (!isOpenEmpty(b[i])) continue;
      let glass: number;
      if (avoidLines) {
        const safe = safeColours(b, i, glasses);
        glass = safe[rng.int(safe.length)];
      } else glass = rng.int(glasses);
      b[i] = (b[i] & SAND_BITS) | glassByte(glass);
      cells.push(i);
      drawn.push(glass);
    }
  }
  return { cells, glasses: drawn };
}

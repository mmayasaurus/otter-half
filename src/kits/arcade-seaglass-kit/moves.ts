// Legal moves, the guaranteed move, the reshuffle and the wash-in (spec 4.3 and 4.12).
import { SG_CELLS, SG_COLS, SG_ROWS } from './constants';
import {
  areAdjacent, type Bytes, hasTile, isFreeTile, isGlass, isHole, isMoonstone, isPlainGlass, isSpecial, isTangled, kindOf,
  MOONSTONE, NEIGHBORS, SAND_BITS, swapTiles, TILE_BITS,
} from './board';
import { safeColours } from './gravity';
import { hasLine, lineThrough } from './matches';
import type { Stream } from './prng';
import type { InvalidReason, Move } from './types';

/** Legality of swapping two adjacent cells (rules 3 and 4 of spec 4.3). */
export function pairReason(b: Bytes, i: number, j: number): InvalidReason | null {
  const ci = b[i];
  const cj = b[j];
  if (!isFreeTile(ci) || !isFreeTile(cj)) return 'fixed';
  const si = isSpecial(ci);
  const sj = isSpecial(cj);
  if (si && sj) return null;                                 // special pair
  const mi = isMoonstone(ci);
  const mj = isMoonstone(cj);
  if (mi || mj) return isGlass(mi ? cj : ci) ? null : 'no-match';   // moonstone swap
  if (kindOf(ci) === kindOf(cj)) return 'no-match';           // same glass: nothing would change
  swapTiles(b, i, j);
  const ok = lineThrough(b, i) || lineThrough(b, j);
  swapTiles(b, i, j);
  return ok ? null : 'no-match';
}

export function moveReason(b: Bytes, playing: boolean, move: Move): InvalidReason | null {
  if (!playing) return 'not-playing';
  if (!move || !areAdjacent(move.a, move.b)) return 'not-adjacent';
  if (isHole(b[move.a]) || isHole(b[move.b])) return 'fixed';
  return pairReason(b, move.a, move.b);
}

/** Each unordered legal pair once, a < b, sorted by a then b. */
export function listLegalMoves(b: Bytes): Move[] {
  const out: Move[] = [];
  for (let i = 0; i < SG_CELLS; i++) {
    if (!isFreeTile(b[i])) continue;
    if (i % SG_COLS < SG_COLS - 1 && pairReason(b, i, i + 1) === null) out.push({ a: i, b: i + 1 });
    if (i + SG_COLS < SG_CELLS && pairReason(b, i, i + SG_COLS) === null) out.push({ a: i, b: i + SG_COLS });
  }
  return out;
}

export function anyLegalMove(b: Bytes): boolean {
  for (let i = 0; i < SG_CELLS; i++) {
    if (!isFreeTile(b[i])) continue;
    if (i % SG_COLS < SG_COLS - 1 && pairReason(b, i, i + 1) === null) return true;
    if (i + SG_COLS < SG_CELLS && pairReason(b, i, i + SG_COLS) === null) return true;
  }
  return false;
}

/**
 * Banned-colour fill: gives each listed cell (ascending) a uniformly drawn colour among those that do not
 * complete a line through it. `tangled` marks cells whose new tile is held in kelp.
 */
export function fillCells(b: Bytes, cells: readonly number[], rng: Stream, glasses: number, tangled?: Uint8Array): void {
  for (const cell of cells) b[cell] &= SAND_BITS;
  for (const cell of cells) {
    const isKelp = tangled !== undefined && tangled[cell] === 1;
    const safe = safeColours(b, cell, glasses, isKelp);
    const glass = safe[rng.int(safe.length)];
    b[cell] = (b[cell] & SAND_BITS) | (glass + 1) | (isKelp ? 0x20 : 0);
  }
}

/** Turns one plain glass tile that has a swappable glass neighbour into a Moonstone. Returns its cell or -1. */
export function washIn(b: Bytes, rng: Stream): number {
  const candidates: number[] = [];
  for (let i = 0; i < SG_CELLS; i++) {
    if (!isPlainGlass(b[i])) continue;
    for (const n of NEIGHBORS[i]) {
      if (isGlass(b[n]) && !isTangled(b[n])) { candidates.push(i); break; }
    }
  }
  if (candidates.length === 0) return -1;
  const cell = candidates[rng.int(candidates.length)];
  b[cell] = (b[cell] & SAND_BITS) | MOONSTONE;
  return cell;
}

export interface Reshuffle { moves: Array<{ from: number; to: number }>; washedIn?: number; }

/**
 * Guarantees a legal move on a settled board that has none: shuffle the plain glass (50 tries), then
 * re-colour it (20 tries), then wash a Moonstone in.
 */
export function reshuffle(b: Bytes, rng: Stream, glasses: number): Reshuffle {
  const cells: number[] = [];
  for (let i = 0; i < SG_CELLS; i++) if (isPlainGlass(b[i])) cells.push(i);
  const n = cells.length;
  const original = cells.map((i) => b[i] & TILE_BITS);

  for (let attempt = 0; attempt < 50 && n >= 2; attempt++) {
    const origin = cells.slice();
    for (let i = n - 1; i > 0; i--) {
      const j = rng.int(i + 1);
      const t = origin[i];
      origin[i] = origin[j];
      origin[j] = t;
    }
    for (let k = 0; k < n; k++) b[cells[k]] = (b[cells[k]] & SAND_BITS) | original[cells.indexOf(origin[k])];
    if (!hasLine(b) && anyLegalMove(b)) {
      const moves: Array<{ from: number; to: number }> = [];
      for (let k = 0; k < n; k++) if (origin[k] !== cells[k]) moves.push({ from: origin[k], to: cells[k] });
      return { moves };
    }
  }
  for (let attempt = 0; attempt < 20 && n >= 1; attempt++) {
    fillCells(b, cells, rng, glasses);
    if (!hasLine(b) && anyLegalMove(b)) return { moves: [] };
  }
  for (let k = 0; k < n; k++) b[cells[k]] = (b[cells[k]] & SAND_BITS) | original[k];
  const washed = washIn(b, rng);
  return washed >= 0 ? { moves: [], washedIn: washed } : { moves: [] };
}

export { hasTile, SG_ROWS };

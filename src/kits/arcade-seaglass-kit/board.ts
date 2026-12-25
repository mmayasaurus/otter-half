// The byte board: one byte per cell, the same layout the codec stores (spec 5.3).
//
//   bits 0-2  kind   0 no tile · 1..6 glass index + 1 · 7 colourless tile
//   bits 3-4  aux    kind 1-6: special (0 none, 1 wave-h, 2 wave-v, 3 whirlpool)
//                    kind 7:   0 anchor, 1 moonstone        kind 0: barnacle hits
//   bit  5    flag   kind 1-6: tangled                      kind 0: hole
//   bits 6-7  sand layers
//
// The engine works on a Uint8Array(56); SgState.cells is the decoded view of it.
import { NO_GLASS, SG_CELLS, SG_COLS, SG_ROWS } from './constants';
import type { SgCell, SgState, Special, Tile } from './types';

export type Bytes = Uint8Array;

export const TILE_BITS = 0x3f;
export const SAND_BITS = 0xc0;
export const HOLE = 0x20;
export const MOONSTONE = 0x0f;
export const ANCHOR = 0x07;
export const TANGLE = 0x20;

export const WAVE_H = 1;
export const WAVE_V = 2;
export const WHIRL = 3;

export const kindOf = (c: number): number => c & 7;
export const hasTile = (c: number): boolean => (c & 7) !== 0;
export const isHole = (c: number): boolean => (c & 0x27) === HOLE;
export const barnacleOf = (c: number): number => ((c & 0x27) === 0 ? (c >> 3) & 3 : 0);
export const isBarnacle = (c: number): boolean => (c & 0x27) === 0 && (c & 0x18) !== 0;
/** A cell of the board with nothing on it: no tile, no hole, no barnacle. */
export const isOpenEmpty = (c: number): boolean => (c & TILE_BITS) === 0;
export const isGlass = (c: number): boolean => (c & 7) !== 0 && (c & 7) !== 7;
/** Match key: 1..6 for matchable glass, 0 for everything that breaks a run. */
export const matchKey = (c: number): number => ((c & 7) === 7 ? 0 : c & 7);
export const glassOf = (c: number): number => (isGlass(c) ? (c & 7) - 1 : NO_GLASS);
export const isMoonstone = (c: number): boolean => (c & 0x1f) === MOONSTONE;
export const isAnchor = (c: number): boolean => (c & 0x1f) === ANCHOR;
export const isTangled = (c: number): boolean => isGlass(c) && (c & TANGLE) !== 0;
/** 0 none, 1 wave-h, 2 wave-v, 3 whirlpool, 4 moonstone. */
export const specialCode = (c: number): number => (isGlass(c) ? (c >> 3) & 3 : isMoonstone(c) ? 4 : 0);
export const isSpecial = (c: number): boolean => specialCode(c) !== 0;
/** A tile that can be swapped, fall and drift: any tile that is not tangled. */
export const isFreeTile = (c: number): boolean => (c & 7) !== 0 && !isTangled(c);
/** Plain free glass: no special, not tangled, not an anchor, not a moonstone. */
export const isPlainGlass = (c: number): boolean => isGlass(c) && (c & 0x38) === 0;
/** Holes, barnacles and tangled tiles never move. */
export const isFixed = (c: number): boolean => !hasTile(c) ? (c & TILE_BITS) !== 0 : isTangled(c);
export const sandOf = (c: number): number => c >> 6;

export const SPECIAL_NAMES: readonly (Special | null)[] = [null, 'wave-h', 'wave-v', 'whirlpool', 'moonstone'];
export const specialOf = (c: number): Special | null => SPECIAL_NAMES[specialCode(c)];
export function specialCodeOf(special: Special): number {
  return special === 'wave-h' ? WAVE_H : special === 'wave-v' ? WAVE_V : special === 'whirlpool' ? WHIRL : 4;
}

export const glassByte = (glass: number, special = 0, tangled = false): number =>
  (glass + 1) | (special << 3) | (tangled ? TANGLE : 0);

export const rowOf = (index: number): number => (index / SG_COLS) | 0;
export const colOf = (index: number): number => index % SG_COLS;
export const at = (col: number, row: number): number => row * SG_COLS + col;

/** Orthogonal neighbours per cell in the order N, E, S, W. */
export const NEIGHBORS: ReadonlyArray<ReadonlyArray<number>> = Array.from({ length: SG_CELLS }, (_, i) => {
  const col = colOf(i);
  const row = rowOf(i);
  const out: number[] = [];
  if (row > 0) out.push(i - SG_COLS);
  if (col < SG_COLS - 1) out.push(i + 1);
  if (row < SG_ROWS - 1) out.push(i + SG_COLS);
  if (col > 0) out.push(i - 1);
  return out;
});

export function areAdjacent(a: number, b: number): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  if (a < 0 || b < 0 || a >= SG_CELLS || b >= SG_CELLS) return false;
  const d = Math.abs(a - b);
  return d === SG_COLS || (d === 1 && rowOf(a) === rowOf(b));
}

/** Exchange the tiles of two cells. Sand stays with its cell. */
export function swapTiles(b: Bytes, i: number, j: number): void {
  const ti = b[i] & TILE_BITS;
  b[i] = (b[i] & SAND_BITS) | (b[j] & TILE_BITS);
  b[j] = (b[j] & SAND_BITS) | ti;
}

// ---------- SgCell <-> byte ----------

export function encodeTile(tile: Tile): number {
  if (tile.anchor) return ANCHOR;
  if (tile.special === 'moonstone' || tile.glass < 0) return tile.special === 'moonstone' ? MOONSTONE : ANCHOR;
  const special = tile.special ? specialCodeOf(tile.special) : 0;
  return glassByte(tile.glass, special, tile.tangled === true);
}

export function encodeCell(cell: SgCell): number {
  if (cell.hole) return HOLE;
  const sand = (cell.sand & 3) << 6;
  if (cell.barnacle > 0) return sand | (cell.barnacle << 3);
  return sand | (cell.tile ? encodeTile(cell.tile) : 0);
}

export function decodeTile(c: number): Tile | null {
  const kind = c & 7;
  if (kind === 0) return null;
  if (kind === 7) return (c & 0x18) === 0 ? { glass: NO_GLASS, anchor: true } : { glass: NO_GLASS, special: 'moonstone' };
  const tile: Tile = { glass: kind - 1 };
  const special = (c >> 3) & 3;
  if (special) tile.special = SPECIAL_NAMES[special] as Special;
  if (c & TANGLE) tile.tangled = true;
  return tile;
}

export function decodeCell(c: number): SgCell {
  if (isHole(c)) return { tile: null, sand: 0, barnacle: 0, hole: true };
  return {
    tile: decodeTile(c),
    sand: (c >> 6) as 0 | 1 | 2,
    barnacle: barnacleOf(c) as 0 | 1 | 2 | 3,
    hole: false,
  };
}

export function encodeCells(cells: readonly SgCell[]): Bytes {
  const b = new Uint8Array(SG_CELLS);
  for (let i = 0; i < SG_CELLS; i++) b[i] = encodeCell(cells[i]);
  return b;
}

export function decodeCells(b: Bytes): SgCell[] {
  const cells: SgCell[] = new Array(SG_CELLS);
  for (let i = 0; i < SG_CELLS; i++) cells[i] = decodeCell(b[i]);
  return cells;
}

// States are immutable, so the byte board of a state can be remembered for the next call.
const BYTES = new WeakMap<SgState, Bytes>();

/** The byte board of a state. Treat the result as read-only; copy it before changing anything. */
export function bytesOf(state: SgState): Bytes {
  let b = BYTES.get(state);
  if (!b) {
    b = encodeCells(state.cells);
    BYTES.set(state, b);
  }
  return b;
}

export function rememberBytes(state: SgState, b: Bytes): void { BYTES.set(state, b); }

/** The seabed cell of a column: its lowest non-hole cell, or -1 when the column is all holes. */
export function seabedOf(b: Bytes, col: number): number {
  for (let row = SG_ROWS - 1; row >= 0; row--) {
    const i = at(col, row);
    if (!isHole(b[i])) return i;
  }
  return -1;
}

export function countSand(b: Bytes): number {
  let n = 0;
  for (let i = 0; i < SG_CELLS; i++) if (!isHole(b[i])) n += b[i] >> 6;
  return n;
}

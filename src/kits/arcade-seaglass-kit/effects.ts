// What each special reaches, the Moonstone's target, and the two-special combos (spec 4.7 and 4.8).
import { SG_CELLS, SG_COLS, SG_ROWS } from './constants';
import {
  type Bytes, colOf, glassOf, isGlass, isHole, isMoonstone, isPlainGlass, isTangled, rowOf, SAND_BITS, specialCode,
  TILE_BITS, WAVE_H, WAVE_V, WHIRL,
} from './board';
import type { ComboKind, Special } from './types';

/** Every non-hole cell of p's row (horizontal) or column, ascending. */
export function lineCells(b: Bytes, p: number, horizontal: boolean): number[] {
  const out: number[] = [];
  if (horizontal) {
    const start = rowOf(p) * SG_COLS;
    for (let i = start; i < start + SG_COLS; i++) if (!isHole(b[i])) out.push(i);
  } else {
    for (let i = colOf(p); i < SG_CELLS; i += SG_COLS) if (!isHole(b[i])) out.push(i);
  }
  return out;
}

/** The (2r+1) square block centred on p, clipped to the board, holes left out, ascending. */
export function blockCells(b: Bytes, p: number, radius: number): number[] {
  const out: number[] = [];
  const pc = colOf(p);
  const pr = rowOf(p);
  for (let row = Math.max(0, pr - radius); row <= Math.min(SG_ROWS - 1, pr + radius); row++) {
    for (let col = Math.max(0, pc - radius); col <= Math.min(SG_COLS - 1, pc + radius); col++) {
      const i = row * SG_COLS + col;
      if (!isHole(b[i])) out.push(i);
    }
  }
  return out;
}

/** Rows and columns within `radius` of p (radius 0 = one row and one column), holes left out, ascending. */
export function crossCells(b: Bytes, p: number, radius: number): number[] {
  const out: number[] = [];
  const pc = colOf(p);
  const pr = rowOf(p);
  for (let i = 0; i < SG_CELLS; i++) {
    if (isHole(b[i])) continue;
    if (Math.abs(colOf(i) - pc) <= radius || Math.abs(rowOf(i) - pr) <= radius) out.push(i);
  }
  return out;
}

/** Every cell holding a tile of this glass (plain, special or tangled), ascending. */
export function glassCells(b: Bytes, glass: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < SG_CELLS; i++) if (isGlass(b[i]) && glassOf(b[i]) === glass) out.push(i);
  return out;
}

/** The most numerous glass among tiles outside `inSet` (ties: lowest glass index), or -1 when none is left. */
export function busiestGlass(b: Bytes, inSet: Uint8Array): number {
  const counts = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < SG_CELLS; i++) if (!inSet[i] && isGlass(b[i])) counts[glassOf(b[i])]++;
  let best = -1;
  let bestCount = 0;
  for (let g = 0; g < 6; g++) if (counts[g] > bestCount) { best = g; bestCount = counts[g]; }
  return best;
}

export interface ComboPlan {
  kind: ComboKind;
  /** The special reported on the combined `activate` step. */
  special: Special;
  /** Effect cells, ascending; always includes both swapped cells. */
  cells: number[];
  /** Cells the step reports as reached (for a tide: the tiles of that glass). */
  reported: number[];
}

/**
 * Plans the combined effect of a special-pair swap, centred on `to` (the cell the gesture moved to), on the
 * post-swap board. Tide combos convert the board's plain tiles of that glass in place.
 */
export function planCombo(b: Bytes, from: number, to: number): ComboPlan {
  const codeFrom = specialCode(b[from]);
  const codeTo = specialCode(b[to]);
  const moons = (codeFrom === 4 ? 1 : 0) + (codeTo === 4 ? 1 : 0);
  const whirls = (codeFrom === WHIRL ? 1 : 0) + (codeTo === WHIRL ? 1 : 0);
  const withPair = (cells: number[]): number[] => {
    const set = new Set(cells);
    set.add(from);
    set.add(to);
    return [...set].sort((x, y) => x - y);
  };
  const nameAt = (code: number): Special => (code === 4 ? 'moonstone' : code === WHIRL ? 'whirlpool' : code === WAVE_V ? 'wave-v' : 'wave-h');

  if (moons === 2) {
    const all: number[] = [];
    for (let i = 0; i < SG_CELLS; i++) if ((b[i] & 7) !== 0) all.push(i);
    return { kind: 'full-moon', special: 'moonstone', cells: withPair(all), reported: all };
  }
  if (moons === 1) {
    const other = codeFrom === 4 ? to : from;
    const glass = glassOf(b[other]);
    const toWhirl = specialCode(b[other]) === WHIRL;
    const reached = glassCells(b, glass).filter((i) => i !== from && i !== to);
    for (const i of reached) {
      if (!isPlainGlass(b[i]) || isTangled(b[i])) continue;   // tangled tiles are freed, not converted
      const code = toWhirl ? WHIRL : i % 2 === 0 ? WAVE_H : WAVE_V;
      b[i] = (b[i] & SAND_BITS) | ((b[i] & TILE_BITS) | (code << 3));
    }
    return { kind: toWhirl ? 'whirl-tide' : 'wave-tide', special: 'moonstone', cells: withPair(reached), reported: reached };
  }
  if (whirls === 2) {
    const cells = blockCells(b, to, 2);
    return { kind: 'maelstrom', special: 'whirlpool', cells: withPair(cells), reported: cells };
  }
  if (whirls === 1) {
    const cells = crossCells(b, to, 1);
    return { kind: 'tidal-cross', special: nameAt(codeTo), cells: withPair(cells), reported: cells };
  }
  const cells = crossCells(b, to, 0);
  return { kind: 'cross', special: nameAt(codeTo), cells: withPair(cells), reported: cells };
}

export { isMoonstone };

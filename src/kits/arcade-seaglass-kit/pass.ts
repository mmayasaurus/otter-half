// One clearing pass up to and including the barnacle splash and the creation of group specials (spec 4.6,
// steps 1 to 4). Shared by the engine (which then scores, drops and refills) and by the bot's one-pass
// evaluation. Works on a byte board in place.
import { SG_CELLS } from './constants';
import {
  type Bytes, barnacleOf, glassByte, glassOf, hasTile, isAnchor, isBarnacle, isGlass, isHole, isMoonstone, isSpecial,
  isTangled, MOONSTONE, NEIGHBORS, SAND_BITS, specialCode, SPECIAL_NAMES, swapTiles, TANGLE, WAVE_H, WHIRL,
} from './board';
import { blockCells, busiestGlass, glassCells, lineCells, planCombo } from './effects';
import { classifyGroup, findGroups, type Group, madeCode, type MadeSpecial, pivotOf, type Swap } from './matches';
import type { ComboKind, Special } from './types';

export interface PassSeed {
  /** Cells that start in the clear set, ascending. */
  cells: number[];
  groups: Group[];
  /** The swap of the first pass of a move (pivot and Wave direction), else null. */
  swap: Swap | null;
  /** A swapped Moonstone and the glass it was swapped with. */
  moon?: { at: number; glass: number };
  /** A special-pair combo: both swapped tiles are consumed and do not fire on their own. */
  combo?: { kind: ComboKind; at: number; special: Special; cells: number[]; spent: [number, number]; used: Special[] };
}

export interface Activation { at: number; special: Special; cells: number[]; combo?: ComboKind; }
export interface Made { at: number; kind: MadeSpecial; code: number; special: Special; glass: number; from: number[]; }

export interface PassResult {
  activations: Activation[];
  /** Cells whose tile was removed, ascending, and the glass each held (-1 for a Moonstone). */
  removed: number[];
  removedGlass: number[];
  byGlass: number[];
  sand: number[];
  barnacleHits: number[];
  barnaclesGone: number[];
  untangled: number[];
  made: Made[];
  used: Special[];
}

/** The seed of a pass that clears the given match groups. */
export function seedFromGroups(groups: Group[], swap: Swap | null): PassSeed {
  const cells: number[] = [];
  for (const group of groups) for (const cell of group.cells) cells.push(cell);
  cells.sort((x, y) => x - y);
  return { cells, groups, swap };
}

/**
 * Exchanges the two tiles and returns the seed of the move's first pass (spec 4.4 step 3). The move must be
 * legal. `to` is the cell the gesture moved to: combos are centred on it.
 */
export function firstSeed(b: Bytes, from: number, to: number): PassSeed {
  swapTiles(b, from, to);
  const specialFrom = isSpecial(b[from]);
  const specialTo = isSpecial(b[to]);
  if (specialFrom && specialTo) {
    const used = [SPECIAL_NAMES[specialCode(b[from])] as Special, SPECIAL_NAMES[specialCode(b[to])] as Special];
    const plan = planCombo(b, from, to);
    return {
      cells: plan.cells, groups: [], swap: null,
      combo: { kind: plan.kind, at: to, special: plan.special, cells: plan.reported, spent: [from, to], used },
    };
  }
  const moonFrom = isMoonstone(b[from]);
  const moonTo = isMoonstone(b[to]);
  if (moonFrom !== moonTo) {
    const moonAt = moonFrom ? from : to;
    const glass = glassOf(b[moonFrom ? to : from]);
    const cells = glassCells(b, glass);
    cells.push(moonAt);
    cells.sort((x, y) => x - y);
    return { cells, groups: [], swap: null, moon: { at: moonAt, glass } };
  }
  return seedFromGroups(findGroups(b), { a: from, b: to });
}

export function clearPhase(b: Bytes, seed: PassSeed, tier: number): PassResult {
  const result: PassResult = {
    activations: [], removed: [], removedGlass: [], byGlass: [0, 0, 0, 0, 0, 0], sand: [], barnacleHits: [],
    barnaclesGone: [], untangled: [], made: [], used: [],
  };
  const inSet = new Uint8Array(SG_CELLS);
  const queue: number[] = [];
  const spentA = seed.combo ? seed.combo.spent[0] : -1;
  const spentB = seed.combo ? seed.combo.spent[1] : -1;
  const add = (cell: number): void => {
    if (inSet[cell]) return;
    const c = b[cell];
    if (isHole(c)) return;
    inSet[cell] = 1;
    if (isSpecial(c) && cell !== spentA && cell !== spentB) queue.push(cell);
  };

  // Where the group specials will appear is decided on the board as it stands before the clearing.
  for (const group of seed.groups) {
    const kind = classifyGroup(group, tier);
    if (!kind) continue;
    const pivot = pivotOf(group, kind, b, seed.swap);
    if (pivot < 0) continue;
    const code = madeCode(group, kind, seed.swap);
    result.made.push({
      at: pivot, kind, code, special: SPECIAL_NAMES[code] as Special,
      glass: kind === 'moonstone' ? -1 : group.glass, from: group.cells,
    });
  }

  // 1. Activation: specials in the clear set fire in ascending order; the ones they reach queue up behind.
  for (const cell of seed.cells) add(cell);
  if (seed.combo) {
    result.activations.push({ at: seed.combo.at, special: seed.combo.special, cells: seed.combo.cells, combo: seed.combo.kind });
    for (const special of seed.combo.used) result.used.push(special);
  }
  for (let q = 0; q < queue.length; q++) {
    const p = queue[q];
    const code = specialCode(b[p]);
    let cells: number[];
    if (code === 4) {
      const glass = seed.moon && seed.moon.at === p ? seed.moon.glass : busiestGlass(b, inSet);
      cells = glass < 0 ? [] : glassCells(b, glass);
    } else if (code === WHIRL) cells = blockCells(b, p, 1);
    else cells = lineCells(b, p, code === WAVE_H);
    const special = SPECIAL_NAMES[code] as Special;
    result.activations.push({ at: p, special, cells });
    result.used.push(special);
    for (const cell of cells) add(cell);
  }

  // 2. Apply.
  const hit = new Uint8Array(SG_CELLS);
  for (let i = 0; i < SG_CELLS; i++) {
    if (!inSet[i]) continue;
    const c = b[i];
    if (!hasTile(c)) {
      if (isBarnacle(c)) hit[i] = 1;
      continue;
    }
    if (isAnchor(c)) continue;
    if (isTangled(c)) {
      b[i] = c & ~TANGLE;
      result.untangled.push(i);
      continue;
    }
    result.removed.push(i);
    const glass = glassOf(c);
    result.removedGlass.push(glass);
    if (glass >= 0) result.byGlass[glass]++;
    let sand = c >> 6;
    if (sand > 0) {
      sand--;
      result.sand.push(i);
    }
    b[i] = sand << 6;
  }

  // 3. Barnacle splash: at most one hit per barnacle per pass.
  for (const i of result.removed) for (const n of NEIGHBORS[i]) if (isBarnacle(b[n])) hit[n] = 1;
  for (let i = 0; i < SG_CELLS; i++) {
    if (!hit[i]) continue;
    const left = barnacleOf(b[i]) - 1;
    b[i] = (b[i] & SAND_BITS) | (left << 3);
    result.barnacleHits.push(i);
    if (left === 0) result.barnaclesGone.push(i);
  }

  // 4. Create the group specials on their pivots.
  for (const made of result.made) {
    b[made.at] = (b[made.at] & SAND_BITS) | (made.kind === 'moonstone' ? MOONSTONE : glassByte(made.glass, made.code));
  }
  return result;
}

export { isGlass };

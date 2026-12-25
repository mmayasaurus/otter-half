// Runs, groups, what special a group makes and where (spec 4.5).
import { SG_CELLS, SG_COLS, SG_ROWS } from './constants';
import { type Bytes, colOf, isTangled, matchKey, rowOf, WAVE_H, WAVE_V, WHIRL } from './board';

export interface Run { cells: number[]; horizontal: boolean; }
export interface Group {
  glass: number;
  /** Ascending cell indices. */
  cells: number[];
  runs: Run[];
  longest: number;
  hasH: boolean;
  hasV: boolean;
}

/** Every maximal horizontal or vertical run of three or more matchable tiles of one glass. */
export function findRuns(b: Bytes): Run[] {
  const runs: Run[] = [];
  for (let row = 0; row < SG_ROWS; row++) {
    let col = 0;
    while (col < SG_COLS) {
      const start = row * SG_COLS + col;
      const key = matchKey(b[start]);
      let len = 1;
      if (key !== 0) while (col + len < SG_COLS && matchKey(b[start + len]) === key) len++;
      if (key !== 0 && len >= 3) {
        const cells: number[] = [];
        for (let k = 0; k < len; k++) cells.push(start + k);
        runs.push({ cells, horizontal: true });
      }
      col += len;
    }
  }
  for (let col = 0; col < SG_COLS; col++) {
    let row = 0;
    while (row < SG_ROWS) {
      const start = row * SG_COLS + col;
      const key = matchKey(b[start]);
      let len = 1;
      if (key !== 0) while (row + len < SG_ROWS && matchKey(b[start + len * SG_COLS]) === key) len++;
      if (key !== 0 && len >= 3) {
        const cells: number[] = [];
        for (let k = 0; k < len; k++) cells.push(start + k * SG_COLS);
        runs.push({ cells, horizontal: false });
      }
      row += len;
    }
  }
  return runs;
}

/** Runs that share a cell merged into groups, ordered by their lowest cell. */
export function findGroups(b: Bytes): Group[] {
  const runs = findRuns(b);
  if (runs.length === 0) return [];
  const parent = new Int8Array(SG_CELLS).fill(-1);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const run of runs) {
    for (const cell of run.cells) if (parent[cell] === -1) parent[cell] = cell;
    const root = find(run.cells[0]);
    for (let k = 1; k < run.cells.length; k++) parent[find(run.cells[k])] = root;
  }
  const byRoot = new Map<number, Group>();
  for (let cell = 0; cell < SG_CELLS; cell++) {
    if (parent[cell] === -1) continue;
    const root = find(cell);
    let group = byRoot.get(root);
    if (!group) {
      group = { glass: matchKey(b[cell]) - 1, cells: [], runs: [], longest: 0, hasH: false, hasV: false };
      byRoot.set(root, group);
    }
    group.cells.push(cell);
  }
  for (const run of runs) {
    const group = byRoot.get(find(run.cells[0])) as Group;
    group.runs.push(run);
    if (run.cells.length > group.longest) group.longest = run.cells.length;
    if (run.horizontal) group.hasH = true;
    else group.hasV = true;
  }
  return [...byRoot.values()];
}

/** True when any line of three or more exists. */
export function hasLine(b: Bytes): boolean {
  for (let i = 0; i < SG_CELLS; i++) {
    const key = matchKey(b[i]);
    if (key === 0) continue;
    if (colOf(i) < SG_COLS - 2 && matchKey(b[i + 1]) === key && matchKey(b[i + 2]) === key) return true;
    if (rowOf(i) < SG_ROWS - 2 && matchKey(b[i + SG_COLS]) === key && matchKey(b[i + 2 * SG_COLS]) === key) return true;
  }
  return false;
}

/** True when a line of three or more passes through cell i. */
export function lineThrough(b: Bytes, i: number): boolean {
  const key = matchKey(b[i]);
  if (key === 0) return false;
  const col = colOf(i);
  let n = 1;
  for (let c = col - 1, j = i - 1; c >= 0 && matchKey(b[j]) === key; c--, j--) n++;
  for (let c = col + 1, j = i + 1; c < SG_COLS && matchKey(b[j]) === key; c++, j++) n++;
  if (n >= 3) return true;
  n = 1;
  for (let j = i - SG_COLS; j >= 0 && matchKey(b[j]) === key; j -= SG_COLS) n++;
  for (let j = i + SG_COLS; j < SG_CELLS && matchKey(b[j]) === key; j += SG_COLS) n++;
  return n >= 3;
}

export type MadeSpecial = 'moonstone' | 'whirlpool' | 'wave';

/** Which special a group's shape makes under a level's specials tier, or null. */
export function classifyGroup(group: Group, tier: number): MadeSpecial | null {
  if (group.longest >= 5 && tier >= 3) return 'moonstone';
  if (group.hasH && group.hasV && group.cells.length >= 5 && tier >= 2) return 'whirlpool';
  if (group.longest >= 4 && tier >= 1) return 'wave';
  return null;
}

/** The group's longest run; ties go to a horizontal run, then to the lowest starting index. */
export function longestRun(group: Group): Run {
  let best = group.runs[0];
  for (const run of group.runs) {
    if (run.cells.length > best.cells.length) best = run;
    else if (run.cells.length === best.cells.length) {
      if (run.horizontal && !best.horizontal) best = run;
      else if (run.horizontal === best.horizontal && run.cells[0] < best.cells[0]) best = run;
    }
  }
  return best;
}

export interface Swap { a: number; b: number; }

/** The swapped cell this group contains (first pass only), or -1. */
export function swapCellIn(group: Group, swap: Swap | null): number {
  if (!swap) return -1;
  if (group.cells.includes(swap.a)) return swap.a;
  if (group.cells.includes(swap.b)) return swap.b;
  return -1;
}

/**
 * Where a group's special appears, or -1 when it cannot appear anywhere (every cell tangled).
 * `b` is the board before this pass's clearing.
 */
export function pivotOf(group: Group, made: MadeSpecial, b: Bytes, swap: Swap | null): number {
  let pivot = swapCellIn(group, swap);
  if (pivot < 0 && made === 'whirlpool') {
    const inH = new Set<number>();
    for (const run of group.runs) if (run.horizontal) for (const cell of run.cells) inH.add(cell);
    for (const run of group.runs) {
      if (run.horizontal) continue;
      for (const cell of run.cells) {
        if (!inH.has(cell)) continue;
        // lowest on the board first (the highest row index), then the leftmost
        if (pivot < 0 || rowOf(cell) > rowOf(pivot) || (rowOf(cell) === rowOf(pivot) && colOf(cell) < colOf(pivot))) pivot = cell;
      }
    }
  }
  if (pivot < 0) {
    const run = longestRun(group);
    pivot = run.cells[(run.cells.length - 1) >> 1];
  }
  if (isTangled(b[pivot])) {
    pivot = -1;
    for (const cell of group.cells) {
      if (!isTangled(b[cell])) { pivot = cell; break; }
    }
  }
  return pivot;
}

/** The special code a group's special takes: a Wave runs along the swap, otherwise along its longest run. */
export function madeCode(group: Group, made: MadeSpecial, swap: Swap | null): number {
  if (made === 'moonstone') return 4;
  if (made === 'whirlpool') return WHIRL;
  if (swapCellIn(group, swap) >= 0 && swap) return Math.abs(swap.a - swap.b) === 1 ? WAVE_H : WAVE_V;
  return longestRun(group).horizontal ? WAVE_H : WAVE_V;
}

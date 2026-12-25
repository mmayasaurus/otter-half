// The line solver (spec 4.2). It never guesses: if it completes a grid, that grid is the only solution.
import type { Clues } from './clues';

/** 0 unknown, 1 traced, 2 empty. The same codes as a play grid, so a player's grid can be used as knowledge. */
export type Know = 0 | 1 | 2;
export interface Given { i: number; v: 1 | 2 }
export type Grade = 'gentle' | 'standard' | 'deep';

export type SolveResult =
  | { status: 'solved'; grid: Uint8Array; rounds: number; firstRound: number }
  | { status: 'stuck'; grid: Uint8Array; unknown: number[]; rounds: number; firstRound: number }
  | { status: 'contradiction' };

/**
 * The line with every grain set that has the same value in all arrangements of the clue consistent with what is
 * known, or null when no arrangement is.
 */
export function solveLine(clue: readonly number[], line: ArrayLike<number>): Uint8Array | null {
  const n = line.length;
  const m = clue.length;
  const w = m + 1;
  // emptiesBefore[i]: known-empty grains among the first i, to test "this stretch can be a run" in O(1).
  const empties = new Uint8Array(n + 1);
  for (let i = 0; i < n; i++) empties[i + 1] = empties[i]! + (line[i] === 2 ? 1 : 0);
  const canRun = (from: number, to: number): boolean => empties[to] === empties[from];

  // pre[i, j]: the first i grains can hold exactly the first j runs. suf: grains i.. can hold runs j.. .
  const pre = new Uint8Array((n + 1) * w);
  const suf = new Uint8Array((n + 1) * w);
  pre[0] = 1;
  for (let i = 1; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      let ok = line[i - 1] !== 1 && pre[(i - 1) * w + j] === 1;
      if (!ok && j > 0) {
        const s = i - clue[j - 1]!;
        if (s >= 0 && canRun(s, i)) ok = s === 0 ? j === 1 : line[s - 1] !== 1 && pre[(s - 1) * w + j - 1] === 1;
      }
      if (ok) pre[i * w + j] = 1;
    }
  }
  if (!pre[n * w + m]) return null;
  suf[n * w + m] = 1;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m; j >= 0; j--) {
      let ok = line[i] !== 1 && suf[(i + 1) * w + j] === 1;
      if (!ok && j < m) {
        const e = i + clue[j]!;
        if (e <= n && canRun(i, e)) ok = e === n ? j === m - 1 : line[e] !== 1 && suf[(e + 1) * w + j + 1] === 1;
      }
      if (ok) suf[i * w + j] = 1;
    }
  }

  const canTrace = new Uint8Array(n);
  for (let j = 0; j < m; j++) {
    const L = clue[j]!;
    for (let s = 0; s + L <= n; s++) {
      if (!canRun(s, s + L)) continue;
      const left = s === 0 ? j === 0 : line[s - 1] !== 1 && pre[(s - 1) * w + j] === 1;
      if (!left) continue;
      const e = s + L;
      const right = e === n ? j === m - 1 : line[e] !== 1 && suf[(e + 1) * w + j + 1] === 1;
      if (right) canTrace.fill(1, s, e);
    }
  }
  const out = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    let canEmpty = false;
    if (line[k] !== 1) for (let j = 0; j <= m && !canEmpty; j++) canEmpty = pre[k * w + j] === 1 && suf[(k + 1) * w + j] === 1;
    out[k] = canTrace[k] ? (canEmpty ? 0 : 1) : 2;
  }
  return out;
}

/** Propagation in rounds: every line is solved against the same snapshot, so the visiting order never matters. */
export function solveGrid(size: number, clues: Clues, givens: readonly Given[] = []): SolveResult {
  const grid = new Uint8Array(size * size);
  for (const g of givens) {
    if (grid[g.i] && grid[g.i] !== g.v) return { status: 'contradiction' };
    grid[g.i] = g.v;
  }
  let rounds = 0;
  let firstRound = 0;
  const line = new Uint8Array(size);
  for (;;) {
    const found = new Uint8Array(size * size);
    let fresh = 0;
    for (let a = 0; a < 2; a++) {
      for (let index = 0; index < size; index++) {
        const at = (k: number): number => (a === 0 ? index * size + k : k * size + index);
        for (let k = 0; k < size; k++) line[k] = grid[at(k)]!;
        const solved = solveLine((a === 0 ? clues.rows : clues.cols)[index]!, line);
        if (!solved) return { status: 'contradiction' };
        for (let k = 0; k < size; k++) {
          const i = at(k);
          const v = solved[k]!;
          if (!v || grid[i]) continue;
          if (found[i] && found[i] !== v) return { status: 'contradiction' };
          if (!found[i]) fresh++;
          found[i] = v;
        }
      }
    }
    if (!fresh) break;
    for (let i = 0; i < found.length; i++) if (found[i]) grid[i] = found[i]!;
    rounds++;
    if (rounds === 1) firstRound = fresh;
  }
  const unknown: number[] = [];
  for (let i = 0; i < grid.length; i++) if (!grid[i]) unknown.push(i);
  return unknown.length
    ? { status: 'stuck', grid, unknown, rounds, firstRound }
    : { status: 'solved', grid, rounds, firstRound };
}

export function gradeOf(rounds: number): Grade {
  return rounds <= 3 ? 'gentle' : rounds <= 6 ? 'standard' : 'deep';
}

/** The true picture of a solvable puzzle as bits, or null when the clues do not settle it. */
export function maskFromClues(size: number, clues: Clues, givens: readonly Given[] = []): Uint8Array | null {
  const result = solveGrid(size, clues, givens);
  return result.status === 'solved' ? result.grid.map((v) => (v === 1 ? 1 : 0)) : null;
}

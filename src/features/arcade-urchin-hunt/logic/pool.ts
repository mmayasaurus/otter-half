// The rules of a pool: dip, kelp, chord and status. Shared by solo pools, Quick Dip and the Shared Pool.
import { nbrs } from './grid';
import { boardFor, floodCells } from './layout';
import { cellCount, type BoardSpec } from './spec';

/** 1 = me (or seat 0), 2 = my partner (or seat 1). */
export type Who = 1 | 2;

export interface PoolState {
  spec: BoardSpec;
  /** 1 = urchin. Never drawn before the end. */
  layout: Uint8Array;
  counts: Uint8Array;
  /** 1 = safe cell revealed. */
  open: Uint8Array;
  /** 1 = urchin exposed by a dip. */
  ouch: Uint8Array;
  /** 0 none, otherwise who planted it. */
  kelp: Uint8Array;
  /** 0 unopened, otherwise who opened it. */
  openedBy: Uint8Array;
}

export type PoolStatus = 'open' | 'cleared' | 'washed';

/** An untouched pool over a given layout. */
export function newPool(spec: BoardSpec, layout: Uint8Array, counts: Uint8Array): PoolState {
  const n = cellCount(spec);
  return { spec, layout, counts, open: new Uint8Array(n), ouch: new Uint8Array(n), kelp: new Uint8Array(n), openedBy: new Uint8Array(n) };
}

/** The pool a seed, a first cell and a generation describe. */
export function poolFor(spec: BoardSpec, seed: number, first: number | null, gen: number): PoolState {
  const { layout, counts } = boardFor(spec, seed, first, gen);
  return newPool(spec, layout, counts);
}

/** Dips one cell of a state this function may change, ignoring kelp. The building block of `dip` and of replay. */
export function dipInPlace(s: PoolState, cell: number, who: Who, opened: number[], ouched: number[]): void {
  if (!(cell >= 0 && cell < s.open.length) || s.open[cell] || s.ouch[cell]) return;
  if (s.layout[cell]) {
    s.ouch[cell] = 1;
    s.kelp[cell] = 0;
    ouched.push(cell);
    return;
  }
  for (const c of floodCells(s.spec, s.counts, s.open, cell)) {
    s.open[c] = 1;
    s.openedBy[c] = who;
    s.kelp[c] = 0;
    opened.push(c);
  }
}

/**
 * Dips one cell, or the cells of a chord. A cell that carries kelp when the action starts is left alone.
 * Returns the same state object when nothing happened.
 */
export function dip(s: PoolState, cells: readonly number[], who: Who): { state: PoolState; opened: number[]; ouched: number[] } {
  const targets = cells.filter((c) => c >= 0 && c < s.open.length && !s.open[c] && !s.ouch[c] && !s.kelp[c]);
  const opened: number[] = [];
  const ouched: number[] = [];
  if (targets.length === 0) return { state: s, opened, ouched };
  const next: PoolState = { ...s, open: s.open.slice(), ouch: s.ouch.slice(), kelp: s.kelp.slice(), openedBy: s.openedBy.slice() };
  for (const c of targets) dipInPlace(next, c, who, opened, ouched);
  return { state: next, opened, ouched };
}

/** Plants or lifts kelp on a covered cell; anything else is a no-op. */
export function setKelp(s: PoolState, cell: number, on: boolean, who: Who): PoolState {
  if (!(cell >= 0 && cell < s.kelp.length) || s.open[cell] || s.ouch[cell]) return s;
  const value = on ? who : 0;
  if (s.kelp[cell] === value || (on && s.kelp[cell])) return s;
  const kelp = s.kelp.slice();
  kelp[cell] = value;
  return { ...s, kelp };
}

/** The cells a tap on an open number would dip; [] when the number does not have its kelp yet. */
export function chordCells(s: PoolState, cell: number): number[] {
  if (!s.open[cell] || !s.counts[cell]) return [];
  let known = 0;
  const rest: number[] = [];
  for (const nb of nbrs(s.spec)[cell]!) {
    if (s.kelp[nb] || s.ouch[nb]) known++;
    else if (!s.open[nb]) rest.push(nb);
  }
  return known === s.counts[cell] ? rest.sort((a, b) => a - b) : [];
}

export function countOnes(mask: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) n++;
  return n;
}

/** Safe cells that are still covered. */
export function safeCellsLeft(s: PoolState): number {
  let n = 0;
  for (let i = 0; i < s.open.length; i++) if (!s.layout[i] && !s.open[i]) n++;
  return n;
}

export function ouchCount(s: PoolState): number {
  return countOnes(s.ouch);
}

/** From the state alone. A washed pool stays washed even if every safe cell is open. */
export function poolStatus(s: PoolState, ouchLimit: number): PoolStatus {
  if (ouchCount(s) >= ouchLimit) return 'washed';
  return safeCellsLeft(s) === 0 ? 'cleared' : 'open';
}

/** Urchins not yet accounted for: total − kelp − ouches, never below 0. */
export function unmarked(s: PoolState): number {
  if (safeCellsLeft(s) === 0) return 0; // clear: the last kelp plants itself
  let total = 0;
  for (let i = 0; i < s.layout.length; i++) total += s.layout[i]!;
  return Math.max(0, total - countOnes(s.kelp) - ouchCount(s));
}

/** Whole percent of the safe cells that are open; only a finished pool reads 100. */
export function percentOpen(s: PoolState): number {
  const left = safeCellsLeft(s);
  const open = countOnes(s.open);
  if (left === 0) return 100;
  return Math.min(99, Math.round((open / (open + left)) * 100));
}

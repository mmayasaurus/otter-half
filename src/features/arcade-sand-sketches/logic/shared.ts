// Shared grids (spec 4.9): a sparse map of grains in one document, so two phones merge grain by grain.
import { packCells, tryUnpackCells } from '@/kits/arcade-board-kit';
import type { CellState } from './clues';
import type { Change } from './play';

export type Seat = 0 | 1;
/** 1 traced by seat 0, 2 traced by seat 1, 3 pebbled by seat 0, 4 pebbled by seat 1. */
export type CellCode = 1 | 2 | 3 | 4;
export type CellMap = Record<string, CellCode>;
export type CellPatch = Record<string, CellCode | null>;
/** A change on a shared grid keeps who did it, so undo can tell my grain from my partner's. 0 is an empty grain. */
export interface CodedChange { i: number; before: 0 | CellCode; after: 0 | CellCode }

export const cellKey = (i: number): string => i.toString(36).padStart(2, '0');

/** The member's place on the Raft: 0 for the first, 1 for the second (and 0 for anyone unknown). */
export function seatOf(members: ReadonlyArray<{ id: string; joinedAt: number }>, memberId: string): Seat {
  const order = [...members].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
  return order.findIndex((m) => m.id === memberId) === 1 ? 1 : 0;
}

export function codeFor(state: CellState, seat: Seat): 0 | CellCode {
  if (state === 0) return 0;
  return (state === 1 ? 1 + seat : 3 + seat) as CellCode;
}

const isCode = (v: unknown): v is CellCode => v === 1 || v === 2 || v === 3 || v === 4;

export function codeAt(cells: CellMap | undefined, i: number): 0 | CellCode {
  const v = cells?.[cellKey(i)];
  return isCode(v) ? v : 0;
}

/** What the document layer does with a patch on `cells`; pure, so the merge rules can be tested. */
export function applyCellPatch(cells: CellMap | undefined, patch: CellPatch): CellMap {
  const next: CellMap = { ...cells };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete next[key];
    else next[key] = value;
  }
  return next;
}

/** Give my changes their codes against the shared grid as it is now. */
export function codeChanges(cells: CellMap | undefined, changes: readonly Change[], seat: Seat): CodedChange[] {
  return changes.map((c) => ({ i: c.i, before: codeAt(cells, c.i), after: codeFor(c.after, seat) }));
}

export function strokePatch(changes: readonly CodedChange[]): CellPatch {
  return Object.fromEntries(changes.map((c) => [cellKey(c.i), c.after || null]));
}

/** Put back only the grains that still hold exactly what my stroke left, so my partner's work is never trampled. */
export function undoPatch(cells: CellMap | undefined, changes: readonly CodedChange[]): CellPatch {
  return Object.fromEntries(changes.filter((c) => codeAt(cells, c.i) === c.after).map((c) => [cellKey(c.i), c.before || null]));
}

export function redoPatch(cells: CellMap | undefined, changes: readonly CodedChange[]): CellPatch {
  return Object.fromEntries(changes.filter((c) => codeAt(cells, c.i) === c.before).map((c) => [cellKey(c.i), c.after || null]));
}

/** `owners`: 0 nobody, 1 seat 0, 2 seat 1. */
export function toGrid(cells: CellMap | undefined, size: number): { states: Uint8Array; owners: Uint8Array } {
  const states = new Uint8Array(size * size);
  const owners = new Uint8Array(size * size);
  for (let i = 0; i < states.length; i++) {
    const code = codeAt(cells, i);
    if (!code) continue;
    states[i] = code <= 2 ? 1 : 2;
    owners[i] = code % 2 === 1 ? 1 : 2;
  }
  return { states, owners };
}

/** The finished board's two packed strings: the picture, and who traced each of its grains. */
export function packFinished(cells: CellMap | undefined, mask: ArrayLike<number>, size: number): { final: string; by: string } {
  const { states, owners } = toGrid(cells, size);
  return {
    final: packCells(Array.from(mask, (v) => (v ? 1 : 0)), 1),
    by: packCells(Array.from(owners, (o, i) => (mask[i] && states[i] === 1 ? o : 0)), 2),
  };
}

export function unpackFinished(final: string | undefined, by: string | undefined, size: number): { mask: Uint8Array | null; owners: Uint8Array } {
  const n = size * size;
  return {
    mask: final ? tryUnpackCells(final, 1, n) : null,
    owners: (by ? tryUnpackCells(by, 2, n) : null) ?? new Uint8Array(n),
  };
}

/// <reference types="node" />
// Helpers for this kit's unit tests. Not exported from index.ts.
import { SG_CELLS, SG_COLS } from './constants';
import { bytesOf } from './board';
import { stateFromArt } from './levels/art';
import { applyMove } from './engine';
import { hasLine } from './matches';
import type { LevelDef, Move, SgState } from './types';

/**
 * The bulk simulations play a sample by default, so that the check stays quick on a busy machine. SG_FULL=1 plays
 * the counts the spec asks for; run it after touching rules, levels, bot or timeline.
 */
export const FULL = process.env.SG_FULL === '1';
export const games = (sample: number, full: number): number => (FULL ? full : sample);
/** Generous on purpose: a starved machine is not a broken rule. */
export const LONG = { timeout: 600_000 };

/** Six colours in a slanted pattern: no line, and no swap that would make one. */
export const QUIET: readonly string[] = Array.from({ length: 8 }, (_, row) =>
  Array.from({ length: 7 }, (_c, col) => `${'abcdef'[(col + 2 * row) % 6]}.`).join(' '));

/** The quiet board with some cells replaced: { 'col,row': 'a@' }. */
export function art(changes: Record<string, string>): string[] {
  const grid = QUIET.map((row) => row.split(' '));
  for (const [key, cell] of Object.entries(changes)) {
    const [col, row] = key.split(',').map(Number);
    grid[row][col] = cell;
  }
  return grid.map((row) => row.join(' '));
}

export function board(changes: Record<string, string>, opts: Parameters<typeof stateFromArt>[1] = {}): SgState {
  return stateFromArt(art(changes), opts);
}

export const cell = (col: number, row: number): number => row * SG_COLS + col;
export const mv = (c1: number, r1: number, c2: number, r2: number): Move => ({ a: cell(c1, r1), b: cell(c2, r2) });

export const level = (rest: Partial<LevelDef> = {}): LevelDef => ({
  id: 'test', index: 0, glasses: 6, mask: '', moves: 20, objectives: [], stars: [0, 0, 0], band: 'calm', ...rest,
});

/** Problems with the settled-board invariant (spec 4.2), measured without the engine's own shortcuts. */
export function unsettled(state: SgState): string[] {
  const out: string[] = [];
  for (let i = 0; i < SG_CELLS; i++) {
    const c = state.cells[i];
    const blocked = c.hole || c.barnacle > 0;
    if (blocked && c.tile) out.push(`cell ${i} is blocked but holds a tile`);
    if (!blocked && !c.tile) out.push(`cell ${i} is empty`);
  }
  if (hasLine(bytesOf(state))) out.push('a line of three is standing');
  if (state.status === 'playing' && !hasBruteForceMove(state)) out.push('no legal move');
  return out;
}

function hasBruteForceMove(state: SgState): boolean {
  for (let i = 0; i < SG_CELLS; i++) {
    if (i % SG_COLS < SG_COLS - 1 && applyMove(state, { a: i, b: i + 1 }).tally.valid) return true;
    if (i + SG_COLS < SG_CELLS && applyMove(state, { a: i, b: i + SG_COLS }).tally.valid) return true;
  }
  return false;
}

/** The oracle: tries every adjacent pair with a full applyMove. */
export function bruteForceMoves(state: SgState): Move[] {
  const out: Move[] = [];
  for (let i = 0; i < SG_CELLS; i++) {
    if (i % SG_COLS < SG_COLS - 1 && applyMove(state, { a: i, b: i + 1 }).tally.valid) out.push({ a: i, b: i + 1 });
    if (i + SG_COLS < SG_CELLS && applyMove(state, { a: i, b: i + SG_COLS }).tally.valid) out.push({ a: i, b: i + SG_COLS });
  }
  return out;
}

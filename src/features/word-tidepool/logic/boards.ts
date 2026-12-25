// Making a board: a grid from the puzzle kit, its counts, and a name.
import { rng } from '@/core/gamekit';
import type { Dictionary } from '@/kits/word-kit';
import { GEN_VERSION, generateGrid, solveGrid, type GridSolution, type LetterGrid } from '@/kits/word-puzzle-kit';
import { BOARDS } from '../config';
import { POOL_ADJECTIVES, POOL_NOUNS } from '../data/names';
import type { BoardKind, BoardPayload } from './types';

export function poolName(seed: number): string {
  const r = rng(seed).fork('name');
  return `${r.pick(POOL_ADJECTIVES)} ${r.pick(POOL_NOUNS)}`;
}

export const gridOf = (board: Pick<BoardPayload, 'size' | 'cells'>): LetterGrid => ({ gen: GEN_VERSION, size: board.size, cells: board.cells });

export const solveBoard = (dict: Dictionary, board: Pick<BoardPayload, 'size' | 'cells' | 'minLength'>): GridSolution =>
  solveGrid(dict, gridOf(board), board.minLength);

export function makeBoard(dict: Dictionary, seed: number, kind: BoardKind): BoardPayload {
  const { size, minLength, seconds, band, plantLongWord } = BOARDS[kind];
  const r = rng(seed).fork('grid');
  const grid = generateGrid(dict, () => r.next(), { size, minLength, band: [band[0], band[1]], plantLongWord });
  const solved = solveGrid(dict, grid, minLength);
  return {
    kind, size, cells: [...grid.cells], minLength, seconds,
    commonCount: solved.common.length, maxCommonScore: solved.maxCommonScore, name: poolName(seed),
  };
}

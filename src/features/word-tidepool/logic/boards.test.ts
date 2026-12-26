import { beforeAll, describe, expect, it } from 'vitest';
import type { Dictionary } from '@/kits/word-kit';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { BOARDS } from '../config';
import { POOL_ADJECTIVES, POOL_NOUNS } from '../data/names';
import { makeBoard, poolName, solveBoard } from './boards';
import { FIXTURE_A as A, FIXTURE_B as B, FIXTURE_C as C, ROBIN, SAM } from './fixtures';
import { dimmedCells, findPath, wordCellMask } from './trace';

let dict: Dictionary;
beforeAll(() => {
  dict = loadTestDictionary();
});

describe('fixtures', () => {
  it('hold the words the tests rely on', () => {
    const a = solveBoard(dict, A);
    for (const w of [...SAM, ...ROBIN]) expect(a.paths.has(w), w).toBe(true);
    for (const w of ['tides', 'look']) expect(a.paths.has(w), w).toBe(false);
    expect(solveBoard(dict, B).paths.get('quiet')).toHaveLength(4);
    const c = solveBoard(dict, C);
    expect(c.common).toContain('lantern');
    expect(c.all.every((w) => w.length >= 4)).toBe(true);
  });
  it('have no dimmed cell while everything is still to be found', () => {
    const masks = new Map(solveBoard(dict, A).common.map((w) => [w, wordCellMask(A, w)]));
    expect(dimmedCells(16, masks, new Set())).toEqual([]);
    expect(dimmedCells(16, masks, new Set(masks.keys()))).toHaveLength(16);
  });
});

describe('makeBoard', () => {
  it.each(['pool', 'lagoon'] as const)('makes the same %s from the same seed, with true counts', (kind) => {
    const board = makeBoard(dict, 20_261, kind);
    expect(makeBoard(dict, 20_261, kind)).toEqual(board);
    expect(makeBoard(dict, 20_262, kind).cells).not.toEqual(board.cells);
    const solved = solveBoard(dict, board);
    expect(board).toMatchObject({ commonCount: solved.common.length, maxCommonScore: solved.maxCommonScore });
    expect(board.cells).toHaveLength(BOARDS[kind].size ** 2);
    expect(solved.common.every((w) => w.length >= BOARDS[kind].minLength && findPath(board, w) !== null)).toBe(true);
    expect(solved.denied).toEqual([]);
  }, 60_000);
  it('stays inside the band on a run of seeds', () => {
    for (const kind of ['pool', 'lagoon'] as const) {
      const [low, high] = BOARDS[kind].band;
      for (let seed = 1; seed <= 12; seed++) {
        const { commonCount } = makeBoard(dict, seed, kind);
        expect(commonCount).toBeGreaterThanOrEqual(low);
        expect(commonCount).toBeLessThanOrEqual(high);
      }
    }
  }, 60_000);
});

describe('poolName', () => {
  it('is one of 576 and the same every time', () => {
    expect(new Set(POOL_ADJECTIVES).size).toBe(24);
    expect(new Set(POOL_NOUNS).size).toBe(24);
    expect(poolName(5)).toBe(poolName(5));
    expect(poolName(5)).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
  });
  it('avoids the home, the purse and the grim', () => {
    for (const word of [...POOL_ADJECTIVES, ...POOL_NOUNS]) expect(word).not.toMatch(/shell|pearl|coin|gold|cove|dead|grave|bone|lagoon|pool/i);
  });
});

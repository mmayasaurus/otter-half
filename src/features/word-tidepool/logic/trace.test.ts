import { describe, expect, it } from 'vitest';
import { FIXTURE_A as A, FIXTURE_B as B } from './fixtures';
import { dimmedCells, findPath, rotateCells, rotateIndex, unrotateIndex, wordCellMask } from './trace';

describe('findPath', () => {
  it('finds the traceable words of fixture A and no others', () => {
    for (const w of ['tide', 'side', 'dine', 'sand', 'said', 'raid', 'road', 'soar', 'rock', 'cook', 'pool', 'loop', 'poor', 'and', 'end', 'den']) {
      expect(findPath(A, w), w).not.toBeNull();
    }
    for (const w of ['tides', 'look', 'zoo', '']) expect(findPath(A, w), w).toBeNull();
  });
  it('treats qu as one cell and two letters', () => {
    expect(findPath(B, 'quiet')).toEqual([0, 1, 2, 3]);
  });
  it('never uses a cell twice', () => {
    expect(findPath(A, 'dad')).toBeNull(); // the two d's do not share an a
    const pool = findPath(A, 'pool');
    expect(new Set(pool).size).toBe(4);
  });
});

describe('wordCellMask', () => {
  it('is the union over every legal path', () => {
    // r-o-c-k can run along its own row or dip through the o below it.
    expect([...wordCellMask(A, 'rock')].sort((a, b) => a - b)).toEqual([8, 9, 10, 11, 13]);
    // c-o-o: from the c either o may come first.
    const coo = wordCellMask(A, 'coo');
    expect([...coo].sort((a, b) => a - b)).toEqual([9, 10, 13, 14]);
    expect(findPath(A, 'coo')).toHaveLength(3);
  });
  it('is empty for a word that is not there', () => {
    expect(wordCellMask(A, 'look').size).toBe(0);
  });
});

describe('dimmedCells', () => {
  const masks = new Map(['tide', 'rock', 'pool'].map((w) => [w, wordCellMask(A, w)]));
  it('dims what no unfound word can use', () => {
    const before = dimmedCells(16, masks, new Set());
    expect(before).toEqual([4, 5, 6, 7]);
    expect(dimmedCells(16, masks, new Set(['tide']))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
  it('dims everything once nothing is left', () => {
    expect(dimmedCells(16, masks, new Set(['tide', 'rock', 'pool']))).toHaveLength(16);
  });
});

describe('swirl', () => {
  it('comes back after four turns and undoes itself', () => {
    for (const size of [4, 5]) {
      for (let i = 0; i < size * size; i++) {
        expect(rotateIndex(size, i, 4)).toBe(i);
        for (let t = 0; t < 6; t++) expect(unrotateIndex(size, rotateIndex(size, i, t), t)).toBe(i);
      }
    }
  });
  it('turns the top row into the right column', () => {
    expect([0, 1, 2, 3].map((i) => rotateIndex(4, i, 1))).toEqual([3, 7, 11, 15]);
    expect(rotateCells(4, A.cells, 1).slice(0, 4)).toEqual(['p', 'r', 's', 't']);
  });
});

import { beforeAll, expect, it } from 'vitest';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { solveRing } from '@/kits/word-puzzle-kit';
import { RING } from './fixtures';
import { puzzleOf } from './ring';
import { LENGTHS, soundings } from './soundings';

const REQ = ['tank', 'talk', 'table', 'tablet', 'bleat', 'blanket', 'netball', 'tentable', 'tentables'];

beforeAll(() => void loadTestDictionary('core'), 60_000); // reading the word list is slow on a busy machine

it('counts what is left by first letter and length', () => {
  const s = soundings(REQ, new Set(['tank', 'blanket', 'kentle']), RING);
  expect(s.letters).toEqual(['b', 'n', 't']);
  expect(s.cells.t[4]).toEqual({ total: 2, left: 1 });
  expect(s.cells.b[7]).toEqual({ total: 1, left: 0 });
  expect(s.cells.b[4]).toEqual({ total: 0, left: 0 });
  expect(s.cells.t[8]).toEqual({ total: 2, left: 2 });
  expect(s).toMatchObject({ wordsLeft: 7, bloomsTotal: 1, bloomsLeft: 0, rowLeft: { b: 1, n: 1, t: 5 } });
  expect(s.pointsLeft).toBe(1 + 3 + 5 + 3 + 7 + 9 + 11);
  expect(s.pairs).toEqual([{ prefix: 'bl', left: 1 }, { prefix: 'ne', left: 1 }, { prefix: 'ta', left: 3 }, { prefix: 'te', left: 2 }]);
});

it('adds up on the real fixture ring, and to nothing once all is found', { timeout: 30_000 }, () => {
  const { required, maxScore } = solveRing(loadTestDictionary('core'), puzzleOf(RING));
  const s = soundings(required, new Set(), RING);
  expect(s.pointsLeft).toBe(maxScore);
  expect(s.wordsLeft).toBe(required.length);
  expect(LENGTHS.reduce((sum, len) => sum + s.colLeft[len], 0)).toBe(required.length);
  expect(Object.values(s.rowLeft).reduce((a, b) => a + b, 0)).toBe(required.length);
  const done = soundings(required, new Set(required), RING);
  expect(done).toMatchObject({ wordsLeft: 0, pointsLeft: 0, bloomsLeft: 0, pairs: [] });
  expect(done.letters).toEqual(s.letters);
});

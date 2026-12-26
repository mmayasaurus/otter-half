import { describe, expect, it } from 'vitest';
import { TARGET_GAP, TARGET_MAX, TARGET_MIN } from '../config';
import { allTargets, targetsFor, visibleTarget } from './targets';

const lines = (n: number): { giver: 0 | 1 }[] => Array.from({ length: n }, (_, i) => ({ giver: (i % 2) as 0 | 1 }));

describe('targetsFor', () => {
  it('gives whole numbers in range, far enough apart for each giver', () => {
    for (const perGiver of [1, 2, 3]) {
      for (let s = 0; s < 400; s++) {
        const t = targetsFor(`seed${s}`, lines(perGiver * 2));
        for (const x of t) {
          expect(Number.isInteger(x)).toBe(true);
          expect(x).toBeGreaterThanOrEqual(TARGET_MIN);
          expect(x).toBeLessThanOrEqual(TARGET_MAX);
        }
        for (const g of [0, 1]) {
          const own = t.filter((_, i) => i % 2 === g).sort((a, b) => a - b);
          own.slice(1).forEach((x, i) => expect(x - own[i]!).toBeGreaterThanOrEqual(TARGET_GAP));
        }
      }
    }
  });
  it('is the same on both phones and differs between sessions', () => {
    expect(targetsFor('abc', lines(6))).toEqual(targetsFor('abc', lines(6)));
    expect(targetsFor('abc', lines(6))).not.toEqual(targetsFor('abd', lines(6)));
  });
  it('gives up looking for room after a while instead of looping', () => {
    const crowd = Array.from({ length: 40 }, () => ({ giver: 0 as const }));
    expect(targetsFor('crowd', crowd)).toHaveLength(40);
  });
});

describe('visibleTarget', () => {
  const input = { seed: 'abc', lines: lines(6), mySeat: 0 as const, revealed: [0], open: {} };
  const truth = targetsFor('abc', lines(6));
  it('always shows my own buoys and keeps the others hidden', () => {
    expect([0, 1, 2, 3, 4, 5].map((i) => visibleTarget(input, i))).toEqual([truth[0], undefined, truth[2], undefined, truth[4], undefined]);
    expect(visibleTarget({ ...input, revealed: [] }, 1)).toBeUndefined();
    expect(visibleTarget(input, 9)).toBeUndefined();
  });
  it('shows a line once its marker is locked, and nothing for a pass', () => {
    expect(visibleTarget({ ...input, open: { 1: 0 } }, 1)).toBe(truth[1]);
    expect(visibleTarget({ ...input, open: { 1: 40 } }, 3)).toBeUndefined();
    expect(visibleTarget({ ...input, open: { 1: null } }, 1)).toBeUndefined();
  });
  it('shows everything once both mark sheets are open', () => {
    expect([1, 3, 5].map((i) => visibleTarget({ ...input, revealed: [0, 1] }, i))).toEqual([truth[1], truth[3], truth[5]]);
    expect(allTargets({ ...input, revealed: [0, 1] })).toEqual(truth);
    expect(allTargets(input)).toBeUndefined();
  });
});

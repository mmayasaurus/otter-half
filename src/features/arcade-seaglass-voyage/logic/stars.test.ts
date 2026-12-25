import { describe, expect, it } from 'vitest';
import { mergeProgress, starMarks, starsFor } from './stars';
import type { ClearRun } from './types';

const level = { stars: [1000, 2000, 3000] as [number, number, number] };
const run = (over: Partial<ClearRun> = {}): ClearRun =>
  ({ stars: 2, score: 2100, comfort: 'rolling', helped: false, at: 10, rv: 101, ...over });

describe('starsFor', () => {
  it('is 0 without a clear, whatever the score', () => expect(starsFor(level, 9999, false)).toBe(0));
  it('never drops below one for a clear', () => {
    expect(starsFor(level, 0, true)).toBe(1);
    expect(starsFor(level, 1999, true)).toBe(1);
  });
  it('includes the boundaries', () => {
    expect(starsFor(level, 2000, true)).toBe(2);
    expect(starsFor(level, 2999, true)).toBe(2);
    expect(starsFor(level, 3000, true)).toBe(3);
  });
  it('tolerates unsorted thresholds', () => {
    expect(starsFor({ stars: [3000, 1000, 2000] }, 2000, true)).toBe(2);
    expect(starMarks({ stars: [3000, 1000, 2000] })).toEqual({ two: 2000, three: 3000, full: 3300 });
  });
});

describe('mergeProgress', () => {
  it('starts a document on the first clear', () => {
    expect(mergeProgress(undefined, 4, 'a', run())).toEqual({
      level: 4, member: 'a', stars: 2, best: 2100, comfort: 'rolling', helped: false, firstAt: 10, bestAt: 10, rv: 101,
    });
  });
  it('returns the same object when nothing improved, so no write is made', () => {
    const prev = mergeProgress(undefined, 4, 'a', run());
    expect(mergeProgress(prev, 4, 'a', run({ stars: 1, score: 1200, at: 20 }))).toBe(prev);
    expect(mergeProgress(prev, 4, 'a', run({ at: 20 }))).toBe(prev);
  });
  it('keeps stars and best independently', () => {
    const prev = mergeProgress(undefined, 4, 'a', run({ stars: 3, score: 3100 }));
    const more = mergeProgress(prev, 4, 'a', run({ stars: 2, score: 3500, comfort: 'calm', helped: true, at: 30, rv: 102 }));
    expect(more).toMatchObject({ stars: 3, best: 3500, comfort: 'rolling', helped: false, firstAt: 10, bestAt: 30, rv: 102 });
  });
  it('describes the run that set the stars, or tied them with a higher score', () => {
    const prev = mergeProgress(undefined, 4, 'a', run());
    expect(mergeProgress(prev, 4, 'a', run({ stars: 3, score: 3000, comfort: 'calm', helped: true }))).toMatchObject({ stars: 3, comfort: 'calm', helped: true });
    expect(mergeProgress(prev, 4, 'a', run({ score: 2500, comfort: 'choppy' }))).toMatchObject({ stars: 2, comfort: 'choppy' });
  });
});

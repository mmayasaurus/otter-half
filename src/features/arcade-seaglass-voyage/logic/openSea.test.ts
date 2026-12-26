import { describe, expect, it } from 'vitest';
import { createState, deserializeState, serializeState, validateLevel } from '@/kits/arcade-seaglass-kit';
import { campaignLen, chartLevel } from './levels';
import { drawOpenSea, fitOpenMoves, settleOpenSea, starsFrom } from './openSea';
import { starMarks, starsFor } from './stars';

/** Charting plays dozens of boards, and test machines are busy. */
const SLOW = 60_000;

describe('fitting', () => {
  it('takes the fewest moves that enough runs needed', () => {
    expect(fitOpenMoves([5, 9, 12, 20], 0.75)).toBe(12);
    expect(fitOpenMoves([5, 5, 5, 5], 0.75)).toBe(8);              // never a blink of a level
    expect(fitOpenMoves([99, 99, 12, 12], 0.75)).toBeNull();
    expect(fitOpenMoves([], 0.5)).toBeNull();
  });
  it('always gives three rising star marks', () => {
    expect(starsFrom([1000, 1010, 1020])).toEqual([1000, 1050, 1100]);
    expect(starsFrom([])).toEqual([50, 100, 150]);
    const [a, b, c] = starsFrom(Array.from({ length: 100 }, (_, i) => 1000 + i * 20));
    expect([a, b, c]).toEqual([1300, 2100, 2700]);
  });
});

describe('an Open Sea level', () => {
  it('has real star marks, sensible moves and the same answer on both phones', async () => {
    const n = campaignLen() + 1;
    const mine = await chartLevel(n);
    const work = settleOpenSea(n);
    let step = work.next();
    while (!step.done) step = work.next();
    expect(step.value).toEqual(mine);
    expect(validateLevel(mine)).toEqual([]);
    expect(mine.stars[0]).toBeGreaterThan(0);
    expect(mine.stars[1]).toBeGreaterThan(mine.stars[0]);
    expect(mine.stars[2]).toBeGreaterThan(mine.stars[1]);
    expect(mine.moves).toBeGreaterThanOrEqual(8);
    expect(mine.moves).toBeLessThanOrEqual(40);
    expect(starsFor(mine, 0, true)).toBe(1);                       // a bare clear is one star, not three
    expect(starMarks(mine).two).toBeGreaterThan(0);
    expect(drawOpenSea(n).objectives.length).toBeGreaterThan(0);
  }, SLOW);
  it('travels in a saved board, tuned moves and stars included', async () => {
    const level = await chartLevel(campaignLen() + 1);
    const packed = serializeState(createState(level, 9));
    expect(deserializeState(packed).level).toEqual(level);
    expect(serializeState(deserializeState(packed))).toBe(packed);
  }, SLOW);
});

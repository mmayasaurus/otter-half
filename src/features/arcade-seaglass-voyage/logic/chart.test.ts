import { describe, expect, it } from 'vitest';
import {
  SEG_HEIGHT, chapterTotals, deriveChart, needsSettle, nodeXFrac, nodeXY, nodeYUp, raiseLedger, type ChartInput,
} from './chart';
import type { ProgressDoc } from './types';

const p = (level: number, member: string, stars: 1 | 2 | 3 = 1): ProgressDoc =>
  ({ level, member, stars, best: 1000, comfort: 'rolling', helped: false, firstAt: 1, bestAt: 1, rv: 101 });
const chart = (over: Partial<ChartInput> = {}) =>
  deriveChart({ map: undefined, progress: [], me: 'a', partner: 'b', campaignLen: 120, openSea: true, ...over });

describe('unlocking', () => {
  it('opens level 1 on an empty chart', () => {
    const c = chart();
    expect(c).toMatchObject({ unlocked: 1, frontier: 1, next: 1, pairedCount: 0, chaptersDone: 0, boat: { me: 1, partner: 1 } });
    expect(needsSettle(undefined, c.target)).toBe(false);
  });
  it('opens the next level for both, whoever clears', () => {
    expect(chart({ progress: [p(1, 'a')] })).toMatchObject({ unlocked: 2, boat: { me: 2, partner: 1 } });
    expect(chart({ progress: [p(1, 'b')] })).toMatchObject({ unlocked: 2, boat: { me: 1, partner: 2 } });
  });
  it('honours a ledger ahead of the progress (the helper cleared the board)', () => {
    expect(chart({ map: { v: 1, furthest: 4, paired: 0, chapters: 0 }, progress: [p(2, 'a')] })).toMatchObject({ unlocked: 4, frontier: 4 });
  });
  it('caps at the last bundled level when Open Sea is off', () => {
    const progress = Array.from({ length: 20 }, (_, i) => p(i + 1, 'a'));
    expect(chart({ progress, campaignLen: 20, openSea: false })).toMatchObject({ unlocked: 20, frontier: null, next: 20, chaptersDone: 2 });
    expect(chart({ progress, campaignLen: 20 })).toMatchObject({ unlocked: 21, frontier: 21 });
  });
  it('works alone, and ignores a member who is not in the Raft', () => {
    const c = chart({ partner: null, progress: [p(1, 'a'), p(5, 'gone')] });
    expect(c).toMatchObject({ unlocked: 2, pairedCount: 0, boat: { me: 2, partner: null } });
  });
});

describe('pairing and islands', () => {
  it('pairs only when both documents exist', () => {
    const c = chart({ progress: [p(1, 'a', 3), p(1, 'b', 2), p(2, 'a')] });
    expect(c.pairedCount).toBe(1);
    expect(c.stars).toEqual({ me: 4, partner: 2 });
    expect(c.threeStars).toEqual({ me: 1, partner: 0 });
  });
  it('both clearing the same frontier level offline: both documents survive and pair', () => {
    expect(chart({ progress: [p(1, 'a'), p(1, 'b')] })).toMatchObject({ unlocked: 2, pairedCount: 1, target: { furthest: 2, paired: 1, chapters: 0 } });
  });
  it('finishes an island at its twelfth level, and a short last island at its own end', () => {
    expect(chart({ progress: [p(11, 'a')] }).chaptersDone).toBe(0);
    expect(chart({ progress: [p(12, 'a')] }).chaptersDone).toBe(1);
    expect(chart({ progress: [p(19, 'a')], campaignLen: 20 }).chaptersDone).toBe(1);
    expect(chart({ progress: [p(20, 'a')], campaignLen: 20 }).chaptersDone).toBe(2);
  });
  it('totals one island', () => {
    const c = chart({ progress: [p(12, 'a', 3), p(12, 'b', 1), p(13, 'a', 3)] });
    expect(chapterTotals(c.marks, 0, 120)).toEqual({ me: 3, partner: 1, paired: 1 });
  });
});

describe('passes', () => {
  const pass = { kind: 'pass' as const, level: 1, from: 'b', status: 'open' as const, expiresAt: 100 };
  it('flags a level the partner passed to me until it is cleared or drifts', () => {
    expect(chart({ rescues: [pass], now: 50 }).passedToMe.has(1)).toBe(true);
    expect(chart({ rescues: [pass], now: 101 }).passedToMe.has(1)).toBe(false);
    expect(chart({ rescues: [pass], now: 50, progress: [p(1, 'b')] }).passedToMe.has(1)).toBe(false);
    expect(chart({ rescues: [{ ...pass, from: 'a' }], now: 50 }).passedToMe.has(1)).toBe(false);
  });
});

describe('raiseLedger', () => {
  it('only ever raises', () => {
    expect(raiseLedger(undefined, { furthest: 1, paired: 0, chapters: 0 })).toBeUndefined();
    expect(raiseLedger({ furthest: 5, paired: 3, chapters: 0 }, { furthest: 4, paired: 2, chapters: 0 })).toBeUndefined();
    expect(raiseLedger({ furthest: 5, paired: 1, chapters: 0 }, { furthest: 4, paired: 3, chapters: 1 }))
      .toEqual({ next: { furthest: 5, paired: 3, chapters: 1 }, diff: { furthest: 0, paired: 2, chapters: 1 } });
  });
  it('gives the effects to exactly one of two phones settling the same target', () => {
    const target = { furthest: 13, paired: 4, chapters: 1 };
    const first = raiseLedger(undefined, target)!;
    const second = raiseLedger(first.next, target);
    expect(first.diff).toEqual({ furthest: 12, paired: 4, chapters: 1 });
    expect(second).toBeUndefined();
  });
});

describe('geometry', () => {
  it('climbs one row per level and mirrors odd islands', () => {
    expect(nodeYUp(1)).toBe(32);
    expect(nodeYUp(13)).toBe(SEG_HEIGHT + 32);
    expect(nodeXFrac(14)).toBeCloseTo(1 - nodeXFrac(2));
    for (const width of [360, 430]) for (let n = 1; n <= 24; n++) {
      const { x } = nodeXY(n, width);
      expect(x).toBeGreaterThanOrEqual(44);
      expect(x).toBeLessThanOrEqual(width - 44);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { solveRing } from '@/kits/word-puzzle-kit';
import { EVERYDAY, RING, ROBIN, SAM, find } from './fixtures';
import { puzzleOf } from './ring';
import { classify, isBloom, legalFinds, rankAt, thresholds, tideOf } from './score';

const common = { deepFind: false, tier: 'common' };
const req = new Set(solveRing(loadTestDictionary('core'), puzzleOf(RING)).required);

describe('classify', () => {
  it('finds the fixture words in the real answer list', () => {
    for (const w of EVERYDAY) expect(req.has(w), w).toBe(true);
  });
  it('scores by length, with eight extra for a full bloom', () => {
    const pts = (w: string, ring = RING) => classify(w, ring, req, common).pts;
    expect(['tank', 'table', 'tablet', 'tenable', 'tentable', 'tentables'].map((w) => pts(w))).toEqual([1, 3, 5, 7, 9, 11]);
    expect(pts('blanket')).toBe(15);
    expect(pts('blankett')).toBe(17);
    expect(isBloom(RING, 'tenable')).toBe(false);
  });
  it('tells everyday words, deep finds and words of your own apart', () => {
    expect(classify('table', RING, req, common)).toEqual({ w: 'table', pts: 3, req: true });
    expect(classify('kentle', RING, new Set(), { deepFind: true, tier: 'all' })).toEqual({ w: 'kentle', pts: 5, req: false, deep: true });
    expect(classify('bettan', RING, new Set(), { deepFind: false, tier: 'lexicon' })).toMatchObject({ req: false, raft: true });
    expect(classify('blanket', RING, req, common)).toMatchObject({ req: true, bloom: true });
  });
});

describe('thresholds', () => {
  it('match the worked examples', () => {
    expect(thresholds(96)).toEqual([0, 5, 15, 29, 48, 68, 96]);
    expect(thresholds(34)).toEqual([0, 2, 6, 11, 17, 24, 34]);
  });
  it('always climb and always end at the maximum', () => {
    for (let max = 10; max <= 300; max++) {
      const t = thresholds(max);
      expect(t).toHaveLength(7);
      expect(t[6]).toBe(max);
      for (let i = 1; i < 7; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
    }
  });
});

describe('ranks', () => {
  it('change exactly at each threshold', () => {
    const t = thresholds(96);
    t.forEach((at, i) => {
      expect(rankAt(at, 96, true)).toBe(i + 1);
      if (i > 0) expect(rankAt(at - 1, 96, true)).toBe(i);
    });
  });
  it('ask both of you in for King Tide', () => {
    const list = (n: number, by: string, from = 0) => Array.from({ length: n }, (_, i) => find(`w${by}${from + i}`, by, { pts: 0 }));
    const full = find('blanket', SAM, { pts: 96 });
    const joint = { joint: [SAM, ROBIN] as const };
    const short = tideOf([full, ...list(11, SAM), ...list(2, ROBIN)], 96, joint);
    expect(short).toMatchObject({ rank: 6, brimming: true, pct: 100, toNext: null });
    const deep = find('kentle', ROBIN, { req: false, deep: true });
    expect(tideOf([full, ...list(11, SAM), ...list(2, ROBIN), deep], 96, joint)).toMatchObject({ rank: 7, brimming: false });
    expect(tideOf([full, ...list(11, SAM)], 96, { joint: [SAM, null] })).toMatchObject({ rank: 6, brimming: true });
    expect(tideOf([full], 96, { joint: null })).toMatchObject({ rank: 7, brimming: false });
  });
  it('work the example from the spec', () => {
    const sam = [find('tank', SAM), find('table', SAM), find('tablet', SAM)];
    expect(tideOf(sam, 96, { joint: [SAM, ROBIN] })).toMatchObject({ score: 9, rank: 2, toNext: 6 });
    const both = [...sam, find('netball', ROBIN), find('blanket', ROBIN)];
    expect(tideOf(both, 96, { joint: [SAM, ROBIN] })).toMatchObject({
      score: 31, rank: 4, pct: 32, blooms: 1, counts: { [SAM]: 3, [ROBIN]: 2 }, points: { [SAM]: 9, [ROBIN]: 22 },
    });
  });
  it('leave the tide alone for deep finds and never show more than 100 percent', () => {
    expect(tideOf([find('kentle', SAM, { req: false })], 96, { joint: null })).toMatchObject({ score: 0, total: 1, rank: 1 });
    expect(tideOf([find('blanket', SAM, { pts: 140 })], 96, { joint: null }).pct).toBe(100);
  });
});

it('legalFinds ignores words that cannot be on this ring, and doubles', () => {
  const docs = [find('table', SAM), find('bleak', ROBIN), find('table', ROBIN), find('tank', ROBIN)];
  expect(legalFinds(docs, RING).map((d) => [d.w, d.by])).toEqual([['table', SAM], ['tank', ROBIN]]);
});

import { describe, expect, it } from 'vitest';
import type { Mark, RoundFacts } from '../types';
import { PAIR, ROBIN, ROBIN_NET, SAM, SAM_NET, appeal, example, mark, really, round, side } from './fixtures';
import { effectiveSame, keeperFeedText, netTier, practiceRows, practiceScore, scoreGame, scoreRound, standingChallenges } from './score';

const blank = (first: string): string[] => [first, '', '', '', '', ''];
const one = (sam: string, robin: string, over: { marks?: Record<number, Mark>; robinSays?: 'really'; samAppeal?: number } = {}): RoundFacts => round(
  side(blank(sam), { judged: true, ...(over.samAppeal === undefined ? {} : { appeal: appeal(over.samAppeal) }) }),
  side(blank(robin), { judged: true, verdicts: over.robinSays ? really(0) : {} }),
  { marks: over.marks },
);
const pts = (r: RoundFacts, style: 'clash' | 'net') => {
  const { totals } = scoreRound(r, style, PAIR);
  return [totals[SAM], totals[ROBIN]];
};

describe('scoreRound', () => {
  it('matches the worked example', () => {
    const clash = scoreRound(example(appeal(4)), 'clash', PAIR);
    const net = scoreRound(example(appeal(4)), 'net', PAIR);
    expect(clash.cats.map((c) => [c.cells[SAM]!.points, c.cells[ROBIN]!.points])).toEqual([[0, 0], [3, 2], [2, 0], [0, 0], [2, 2], [0, 2]]);
    expect(net.cats.map((c) => [c.cells[SAM]!.points, c.cells[ROBIN]!.points])).toEqual([[3, 3], [2, 1], [1, 0], [3, 3], [1, 1], [0, 1]]);
    expect(clash.totals).toEqual({ [SAM]: 7, [ROBIN]: 6 });
    expect(net.totals).toEqual({ [SAM]: 10, [ROBIN]: 9 });
    expect(clash.matches).toBe(2);
    expect(clash.provisional).toBe(false);
  });
  it('gives nothing for a blank or off-letter answer, even to the bonus', () => {
    expect(pts(one('Silly Socks', ''), 'clash')).toEqual([0, 0]);
    expect(pts(one('Big bang', 'Socks'), 'clash')).toEqual([3, 0]);
  });
  it('takes a challenged answer off unless it is appealed, withdrawn or the same', () => {
    expect(pts(one('Big bang', 'Bat', { robinSays: 'really' }), 'clash')).toEqual([0, 2]);
    expect(pts(one('Big bang', 'Bat', { robinSays: 'really', samAppeal: 0 }), 'clash')).toEqual([3, 2]);
    expect(pts(one('Big bang', 'Bat', { robinSays: 'really', samAppeal: -1 }), 'net')).toEqual([0, 1]);
    expect(pts(one('Big bang', 'Bat'), 'net')).toEqual([2, 1]);
    expect(pts(one('Big bang', 'Bat', { robinSays: 'really', marks: { 0: mark('same') } }), 'net')).toEqual([4, 3]);
  });
  it('pays the bonus on a match in Same Net and never in Clash', () => {
    expect(pts(one('Big bang', 'big bang'), 'net')).toEqual([4, 4]);
    expect(pts(one('Big bang', 'big bang'), 'clash')).toEqual([0, 0]);
  });
  it('follows marks until they are undone', () => {
    expect(effectiveSame('different', undefined)).toBe(false);
    expect(effectiveSame('stem', undefined)).toBe(true);
    expect(effectiveSame('stem', mark('split'))).toBe(false);
    expect(effectiveSame('stem', mark('split', SAM, ROBIN))).toBe(true);
    expect(effectiveSame('different', mark('same'))).toBe(true);
    expect(effectiveSame('different', mark('same', SAM, ROBIN))).toBe(false);
    expect(pts(one('Boats', 'Boat', { marks: { 0: mark('split') } }), 'clash')).toEqual([2, 2]);
  });
  it('is provisional until both have judged and every challenge is settled', () => {
    const open = (sam: boolean, robin: boolean) => scoreRound(round(side(SAM_NET, { judged: sam }), side(ROBIN_NET, { judged: robin, verdicts: really(1) })), 'net', PAIR);
    expect(open(true, false).provisional).toBe(true);
    expect(open(false, true).provisional).toBe(true);
    expect(open(true, false).totals[SAM]).toBe(10); // verdicts that are not locked in do not count yet
    expect(open(true, true).provisional).toBe(true);
    expect(standingChallenges(open(true, true), SAM)).toEqual([1]);
    expect(scoreRound(example(appeal(-1)), 'net', PAIR).provisional).toBe(false);
  });
});

describe('scoreGame', () => {
  const same = (n: 1 | 2 | 3) => round(side(['Bat', 'Bed', 'Bun', 'Bee', 'Bag', 'Box'], { judged: true }), side(['bat', 'bed', 'bun', 'bee', 'bag', 'box'], { judged: true }), { n });
  it('adds three rounds, names the winner and counts the talk', () => {
    const final = scoreGame([example(appeal(4)), { ...example(appeal(-1)), n: 2 }, same(3)], 'clash', PAIR);
    expect(final).toEqual({
      totals: { [SAM]: 12, [ROBIN]: 12 }, byRound: [{ [SAM]: 7, [ROBIN]: 6 }, { [SAM]: 5, [ROBIN]: 6 }, { [SAM]: 0, [ROBIN]: 0 }],
      matches: 10, sweeps: [3], reallys: { [SAM]: 0, [ROBIN]: 2 }, appeals: { [SAM]: 1, [ROBIN]: 0 }, winner: 'draw',
    });
    expect(scoreGame([example(appeal(4)), same(2), same(3)], 'clash', PAIR).winner).toBe(SAM);
    expect(scoreGame([example(), same(2), same(3)], 'clash', PAIR).winner).toBe(ROBIN);
  });
  it('has a tier and no winner in Same Net', () => {
    const final = scoreGame([same(1), same(2), same(3)], 'net', PAIR);
    expect(final).toMatchObject({ winner: null, tier: 4, matches: 18, sweeps: [1, 2, 3] });
  });
  it('steps tiers at 3, 6, 10 and 14', () => {
    expect([0, 2, 3, 5, 6, 9, 10, 13, 14, 18].map(netTier)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('keeperFeedText', () => {
  it('reads as a predicate and shortens the category first', () => {
    expect(keeperFeedText({ answer: 'Bobbing Betty', catText: 'a terrible name for a boat' })).toBe("kept 'Bobbing Betty' as a terrible name for a boat");
    const long = keeperFeedText({ answer: 'b'.repeat(40), catText: 'something '.repeat(6).trim() });
    expect(long.length).toBeLessThanOrEqual(90);
    expect(long).toContain('b'.repeat(40));
    expect(long).toMatch(/…$/);
  });
  it('never passes 90, whatever is typed', () => {
    for (const a of [1, 20, 40]) for (const c of [3, 48, 60]) {
      expect(keeperFeedText({ answer: 'x'.repeat(a), catText: 'y'.repeat(c) }).length).toBeLessThanOrEqual(90);
    }
  });
});

describe('practice', () => {
  it('counts what I keep, and the bonus only with it', () => {
    const rows = practiceRows(['Big bang', 'Bat', 'Socks', '', 'Bed bugs', 'Bun'], 'b');
    expect(practiceScore(rows, [true, true, true, true, true, true])).toBe(6);
    expect(practiceScore(rows, [false, true, true, true, true, false])).toBe(3);
    expect(practiceScore(practiceRows(Array<string>(6).fill('Big bang'), 'b'), Array<boolean>(6).fill(true))).toBe(12);
  });
});

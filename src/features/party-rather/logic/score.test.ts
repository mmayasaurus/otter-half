import { describe, expect, it } from 'vitest';
import { comparePairs, tally } from '@/kits/party-play-kit';
import { feedText, tallyOps, totalLines, NO_TALLIES } from './tallies';
import { counts, handoffLine, hesitation, playersOf, scoreDilemmas, scoreSplit, summaryLines, summaryTitle, tierFor, verdictFor } from './score';
import type { DilemmaEntry, Pick, SplitAnswer, SplitPair } from './types';

const SEATS: [string, string] = ['m1', 'm2'];
/** 'ab!' = picked a, guessed b, with a note; '-' = skipped. */
const entries = (who: string, spec: string): DilemmaEntry[] => spec.split(' ').map((s, step) => ({
  step, memberId: who, sealedAt: step, answer: s[0] === '-' ? null : (s[0] as Pick),
  ...(s[1] ? { prediction: s[1] as Pick } : {}), ...(s[2] ? { note: `because ${step}` } : {}),
}));
const play = (x: string, y: string, depths: (1 | 2 | 3)[] = []) =>
  scoreDilemmas(x.split(' ').map((_, i) => ({ depth: depths[i] ?? 1 })), SEATS, entries('m1', x), entries('m2', y));

describe('scoreDilemmas', () => {
  it('counts twins, called picks and discoveries by seat', () => {
    // 0: twin, both called · 1: split, m1 called, m2 missed · 2: twin, m1 missed, m2 called
    const s = play('aa ab ab', 'aa bb aa');
    expect(s).toMatchObject({ answered: 3, twins: 2, insight: [2, 2], discoveries: 2, sharpest: 1, seats: SEATS });
    const t = tally(comparePairs(entries('m1', 'aa ab ab'), entries('m2', 'aa bb aa')));
    expect([s.answered, s.twins, s.insight, s.discoveries]).toEqual([t.answered, t.same, [t.insight.a, t.insight.b], t.discoveries]);
  });
  it('treats a step either partner skipped as if it never happened', () => {
    const s = play('ab -b aa', 'aa ba -a');
    expect(s).toMatchObject({ answered: 1, twins: 1, insight: [0, 1], discoveries: 1 });
    expect(s.rows[1]).toEqual({ x: null, y: 'b', yGuess: 'a' });
    expect(s).not.toHaveProperty('sharpest');
  });
  it('ranks the sharpest split by misses, then notes, then depth, then order', () => {
    expect(play('ab ab ab', 'ba bb ba').sharpest).toBe(1);      // the only miss
    expect(play('ab ab! ab', 'ba ba ba').sharpest).toBe(1);     // a note
    expect(play('ab ab ab', 'ba ba ba', [1, 1, 3]).sharpest).toBe(2); // depth
    expect(play('ab ab ab', 'ba ba ba').sharpest).toBe(0);      // first of equals
    expect(play('ab! aa', 'ba! bb', [3, 1]).sharpest).toBe(1);  // two misses beat notes and depth
  });
  it('has its own words for all skipped and all matched', () => {
    const none = play('- a', 'a -');
    expect(summaryTitle(none)).toBe('All skipped. Plenty more in the sea.');
    expect(summaryLines(none, 0, 'Blake')).toEqual([]);
    expect([tierFor(none), counts(none)]).toEqual(['none', false]);
    expect(summaryTitle(play('aa aa aa', 'aa aa aa'))).toBe('Full Twin Tide: 3 of 3.');
    expect(summaryTitle(play('aa aa ab', 'aa aa ba'))).toBe('You matched on 2 of 3.');
  });
  it('tells each partner their own side', () => {
    const s = play('ab ab', 'bb bb');
    expect(summaryLines(s, 0, 'Blake')).toEqual(["You called 2 of Blake's picks.", 'Blake called 0 of yours.', '2 new discoveries between you.']);
    expect(summaryLines(s, 1, 'Avery')).toEqual(["You called 0 of Avery's picks.", 'Avery called 2 of yours.', '2 new discoveries between you.']);
  });
  it('gives the tiers of the spec', () => {
    expect(tierFor(play('aa aa aa aa aa', 'aa aa aa aa aa'))).toBe('standard');
    expect(tierFor(play('aa aa aa aa -', 'aa aa aa aa aa'))).toBe('quick');
    expect(handoffLine(play('aa ab ab', 'aa ba aa'))).toBe('Matched on 2 of 3 in Rather Otter');
    expect(playersOf(play('- -', 'a b'))).toEqual(['m2']);
    expect(playersOf(play('-', '-'))).toEqual([]);
  });
});

describe('verdictFor', () => {
  it('has a line for all four outcomes', () => {
    expect(verdictFor('a', 'a', 'a')).toEqual({ verdict: 'twin', called: true, caption: 'Twin Tide. And you called it.' });
    expect(verdictFor('a', 'a', 'b')).toEqual({ verdict: 'twin', called: false, caption: 'Twin Tide. New discovery: you agree more than you guessed.' });
    expect(verdictFor('a', 'b', 'b')).toEqual({ verdict: 'split', called: true, caption: 'You called it.' });
    expect(verdictFor('a', 'b', 'a')).toEqual({ verdict: 'discovery', called: false, caption: 'New discovery.' });
  });
});

describe('scoreSplit', () => {
  const pair = (i: number, pool = `p${i}`): SplitPair => ({ pool, l: `${pool}.${i * 2}`, r: `${pool}.${i * 2 + 1}`, title: pool, lt: 'l', rt: 'r' });
  const ans = (picks: string, t: number[] = [], w = 30): SplitAnswer => ({ picks, t: Array.from(picks, (_, i) => t[i] ?? 15), w });
  const pairs = (n: number): SplitPair[] => Array.from({ length: n }, (_, i) => pair(i));

  it('counts same and skipped', () => {
    const s = scoreSplit(pairs(5), SEATS, ans('LLR-R'), ans('LRR-L'));
    expect(s).toMatchObject({ same: 2, skipped: 1, x: 'LLR-R', y: 'LRR-L', seats: SEATS });
    expect(scoreSplit(pairs(2), SEATS, ans('L-'), ans('-R'))).toMatchObject({ same: 0, skipped: 2, talk: [] });
  });
  it('puts the fastest opposite answers first, ties by order', () => {
    expect(scoreSplit(pairs(4), SEATS, ans('LLLL', [20, 5, 20, 1]), ans('RRRR', [20, 5, 20, 1])).talk).toEqual([3, 1, 0]);
  });
  it('spreads the talk cards over pools unless there are not enough', () => {
    const ps = [pair(0, 'a'), pair(1, 'a'), pair(2, 'b'), pair(3, 'c')];
    expect(scoreSplit(ps, SEATS, ans('LLLL', [1, 2, 9, 9]), ans('RRRR', [1, 2, 9, 9])).talk).toEqual([0, 2, 3]);
    expect(scoreSplit(ps, SEATS, ans('LLLL', [1, 2, 9, 9]), ans('RRRL', [1, 2, 9, 9])).talk).toEqual([0, 2, 1]);
    expect(scoreSplit(pairs(3), SEATS, ans('LLL'), ans('LRL')).talk).toEqual([1]);
  });
  it('falls back to the match you both hesitated over', () => {
    expect(scoreSplit(pairs(3), SEATS, ans('LLR', [5, 28, 5]), ans('LLR', [5, 20, 9])).talk).toEqual([1]);
    expect(scoreSplit(pairs(2), SEATS, ans('--'), ans('--')).talk).toEqual([]);
  });
  it('treats an untimed partner as the middle', () => {
    expect(hesitation(ans('L', [50], 0), 0)).toBe(0.5);
    expect(hesitation(ans('L', [60], 30), 0)).toBe(1);
    expect(hesitation(ans('L', [15], 30), 0)).toBe(0.5);
  });
  it('is only rewarded from ten shared pairs', () => {
    const ten = scoreSplit(pairs(20), SEATS, ans('L'.repeat(20)), ans('L'.repeat(10) + '-'.repeat(10)));
    const nine = scoreSplit(pairs(20), SEATS, ans('L'.repeat(20)), ans('L'.repeat(9) + '-'.repeat(11)));
    expect([tierFor(ten), tierFor(nine)]).toEqual(['quick', 'none']);
    expect(handoffLine(ten)).toBe('In sync on 10 of 20 in Split Second');
  });
});

describe('shared totals', () => {
  const split = (same: number) => ({ v: 1 as const, kind: 'split' as const, seats: SEATS, same, skipped: 2, talk: [], x: 'L'.repeat(20), y: 'L'.repeat(20) });
  it('writes one guarded batch', () => {
    const ops = tallyOps(play('aa ab', 'aa bb'), 's1', 'm1', 5, 0);
    expect(ops[0]).toEqual({ op: 'set', coll: 'party-rather.counted', id: 's1', data: { at: 5, by: 'm1' }, opts: { ifRev: 0 } });
    expect(ops.slice(1).map((o) => (o.op === 'inc' ? [o.field, o.by] : o.op))).toEqual([['sessions', 1], ['cards', 2], ['twins', 1], ['called', 2 + 1], ['discoveries', 1]]);
    expect(tallyOps(split(12), 's2', 'm1', 5, 14).at(-1)).toMatchObject({ op: 'merge', patch: { bestSync: 14 } });
  });
  it('reads as plain sentences, never a percentage', () => {
    expect(totalLines(NO_TALLIES)).toEqual([]);
    expect(totalLines({ ...NO_TALLIES, sessions: 1, cards: 1, twins: 1, called: 1, discoveries: 1, storms: 2, stormPairs: 38, stormSynced: 21, bestSync: 14 }))
      .toEqual(['1 dilemma · 1 Twin Tide · 1 called · 1 discovery', '2 storms · in sync on 21 of 38 swipes · best 14 of 20']);
  });
  it('has news only when there is news', () => {
    expect(feedText(split(17), 16)).toBe('set a new best in Split Second: in sync on 17 of 20');
    expect(feedText(split(17), 17)).toBeUndefined();
    expect(feedText(split(14), 0)).toBeUndefined();
    const seven = Array(7).fill('aa').join(' ');
    expect(feedText(play(seven, seven), 0)).toBe('matched on all 7 in Rather Otter. A full Twin Tide');
    expect(feedText(play('aa aa aa', 'aa aa aa'), 0)).toBeUndefined();
  });
});

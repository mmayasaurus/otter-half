import { describe, expect, it } from 'vitest';
import { comparePairs, tally } from '@/kits/party-play-kit';
import type { Sealed } from '@/kits/party-play-kit';
import {
  feedFor, handoffLine, neverLines, neverRowFor, neverVerdict, outcomeOf, playersOf, scoreNever, scoreWhich, summaryTitle, tierFor, whichLines, whichVerdict,
} from './score';
import type { Have, Who } from './types';

const SEATS: [string, string] = ['ada', 'bo'];
type E = Sealed<string, string>;
const entry = (memberId: string, step: number, answer: string | null, prediction?: string): E =>
  ({ step, memberId, answer, sealedAt: step, ...(prediction ? { prediction } : {}) });
const list = (who: string, answers: (string | null)[]): E[] => answers.map((a, i) => entry(who, i, a));
const steps = (n: number, depth: number[] = []) => Array.from({ length: n }, (_, i) => ({ cardId: `wch-${i}`, text: `do thing ${i}`, depth: depth[i] ?? 1 }));

describe('Which Otter?', () => {
  it('tells all seven outcomes apart', () => {
    const cases: [Who, Who, string][] = [
      ['ada', 'ada', 'one'], ['bo', 'bo', 'one'], ['both', 'both', 'both'], ['neither', 'neither', 'neither'],
      ['ada', 'bo', 'claimed'], ['bo', 'ada', 'deferred'],
      ['both', 'ada', 'near'], ['bo', 'both', 'near'],
      ['neither', 'ada', 'apart'], ['bo', 'neither', 'apart'], ['both', 'neither', 'apart'], ['neither', 'both', 'apart'],
    ];
    for (const [x, y, out] of cases) expect(outcomeOf(x, y, SEATS), `${x} / ${y}`).toBe(out);
  });
  it('adds up a stack, leaves skipped cards out, and agrees with play-kit\'s tally', () => {
    const x = list('ada', ['ada', 'both', 'neither', 'ada', 'bo', 'both', 'neither', null, 'ada']);
    const y = list('bo', ['ada', 'both', 'neither', 'bo', 'ada', 'ada', 'both', 'ada', null]);
    const s = scoreWhich(steps(9), x, y, SEATS);
    expect(s).toMatchObject({ answered: 7, agreed: 3, contested: [3, 4, 5, 6], liveliest: 3 });
    expect(s.titles.map((t) => [t.step, t.holder, t.id])).toEqual([[0, 'ada', 'wch-0.ada'], [1, 'both', 'wch-1.both']]);
    expect(s.rows.map((r) => r.out)).toEqual(['one', 'both', 'neither', 'claimed', 'deferred', 'near', 'apart', undefined, undefined]);
    const t = tally(comparePairs(x, y));
    expect([s.answered, s.agreed]).toEqual([t.answered, t.same]);
  });
  it('ranks the liveliest split by kind, then depth, then order', () => {
    const live = (xs: string[], ys: string[], depth: number[]) => scoreWhich(steps(xs.length, depth), list('ada', xs), list('bo', ys), SEATS).liveliest;
    expect(live(['both', 'ada'], ['ada', 'bo'], [3, 1])).toBe(1);
    expect(live(['ada', 'bo'], ['bo', 'ada'], [1, 2])).toBe(0); // 11 against 11: the earlier card
    expect(live(['ada', 'bo'], ['bo', 'ada'], [1, 3])).toBe(1);
    expect(live(['ada'], ['ada'], [1])).toBeUndefined();
  });
  it('scores a stack banked before the partner had joined like any other', () => {
    const y = list('bo', ['bo', 'ada', 'bo']);
    expect(scoreWhich(steps(3), list('ada', ['@partner', '@partner', 'ada']), y, SEATS))
      .toEqual(scoreWhich(steps(3), list('ada', ['bo', 'bo', 'ada']), y, SEATS));
    const flipped = scoreWhich(steps(1), list('ada', ['ada']), list('bo', ['@partner']), SEATS);
    expect(flipped.titles[0]!.holder).toBe('ada');
  });
  it('leaves a resting card out of everything', () => {
    const s = scoreWhich(steps(2), list('ada', ['ada', 'ada']), list('bo', ['ada', 'ada']), SEATS, new Set([0]));
    expect(s).toMatchObject({ answered: 1, agreed: 1, rows: [{ x: null, y: null }, { x: 'ada', y: 'ada', out: 'one' }] });
    expect(s.titles).toHaveLength(1);
  });
  it('handles all agreed and all skipped', () => {
    const full = scoreWhich(steps(3), list('ada', ['ada', 'bo', 'both']), list('bo', ['ada', 'bo', 'both']), SEATS);
    expect(summaryTitle(full)).toBe('Full Twin Tide: 3 of 3.');
    expect(full.contested).toEqual([]);
    const none = scoreWhich(steps(2), list('ada', [null, 'ada']), list('bo', ['bo', null]), SEATS);
    expect(summaryTitle(none)).toBe('All skipped. Plenty more in the sea.');
    expect([tierFor(none), whichLines(none, 0, 0), feedFor(none, 0)]).toEqual(['none', [], null]);
    expect(playersOf(none)).toEqual(['ada', 'bo']);
    expect(playersOf(scoreWhich(steps(1), list('ada', [null]), list('bo', ['bo']), SEATS))).toEqual(['bo']);
  });
  it('has the caption of the table, from each side', () => {
    const say = (out: Parameters<typeof whichVerdict>[0], holder: Who, me: string) => whichVerdict(out, holder, me, me === 'ada' ? 'Bo' : 'Ada');
    expect(say('one', 'ada', 'ada')).toEqual({ verdict: 'twin', caption: 'Twin Tide. That title is yours.' });
    expect(say('one', 'ada', 'bo')).toEqual({ verdict: 'twin', caption: 'Twin Tide. Ada takes the title.' });
    expect(say('both', 'both', 'bo')).toEqual({ verdict: 'twin', caption: 'Twin Tide. You share this one.' });
    expect(say('neither', 'neither', 'bo')).toEqual({ verdict: 'twin', caption: 'Twin Tide. Neither of you. The title drifts on.' });
    expect(say('claimed', 'ada', 'ada')).toEqual({ verdict: 'split', caption: 'You both claimed it.' });
    expect(say('deferred', 'bo', 'ada')).toEqual({ verdict: 'split', caption: 'You each pointed at the other.' });
    expect(say('near', 'both', 'ada')).toEqual({ verdict: 'split', caption: 'Close. One of you said both.' });
    expect(say('apart', 'neither', 'ada')).toEqual({ verdict: 'split', caption: 'Two different reads.' });
  });
  it('writes its lines in the singular and the plural', () => {
    const s = scoreWhich(steps(4), list('ada', ['ada', 'bo', 'ada', 'ada']), list('bo', ['ada', 'bo', 'bo', 'both']), SEATS);
    expect(whichLines(s, 1, 2)).toEqual(['1 new title for the shelf.', '1 title held again.', '2 still up for debate.', '2 on the story list.']);
    expect(whichLines(s, 2, 0)).toEqual(['2 new titles for the shelf.', '2 still up for debate.']);
  });
});

describe('Never Have I Otter', () => {
  const x = [entry('ada', 0, 'have', 'have'), entry('ada', 1, 'have', 'have'), entry('ada', 2, 'havent', 'havent'), entry('ada', 3, 'have', 'have'), entry('ada', 4, null)];
  const y = [entry('bo', 0, 'have', 'havent'), entry('bo', 1, 'havent', 'have'), entry('bo', 2, 'havent', 'havent'), entry('bo', 3, null), entry('bo', 4, 'have', 'have')];
  it('counts sames, calls per seat, discoveries and haves; guesses on skipped cards are void', () => {
    const s = scoreNever(5, x, y, SEATS);
    expect(s).toMatchObject({ answered: 3, same: 2, insight: [2, 2], discoveries: 2, haveCount: [2, 1] });
    expect(s.rows[3]).toEqual({ x: 'have', y: null });
    expect(s.rows[0]).toEqual({ x: 'have', y: 'have', xGuess: 'have', yGuess: 'havent' });
    expect(neverRowFor(s.rows[1]!, 1)).toEqual({ mine: 'havent', theirs: 'have', myGuess: 'have', theirGuess: 'have' });
    expect(neverLines(s, 0, 'Bo', 1)).toEqual(["You called 2 of Bo's.", 'Bo called 2 of yours.', '2 new discoveries between you.', '1 story on the list.']);
  });
  it('leaves a resting card out', () => {
    expect(scoreNever(5, x, y, SEATS, new Set([0]))).toMatchObject({ answered: 2, same: 1, discoveries: 1, haveCount: [1, 0] });
  });
  it('has the verdict of every row of the table', () => {
    const rows: [Have, Have, Have, string, string][] = [
      ['have', 'have', 'have', 'twin', 'Twin Tide. You both have, and you called it.'],
      ['have', 'have', 'havent', 'twin', 'Twin Tide. New discovery: you both have.'],
      ['havent', 'havent', 'havent', 'twin', 'Twin Tide. Neither of you. Yet.'],
      ['havent', 'havent', 'have', 'twin', 'Twin Tide. New discovery: neither of you has.'],
      ['have', 'havent', 'havent', 'split', 'You called it.'], ['havent', 'have', 'have', 'split', 'You called it.'],
      ['have', 'havent', 'have', 'discovery', 'New discovery.'], ['havent', 'have', 'havent', 'discovery', 'New discovery.'],
    ];
    for (const [mine, theirs, guess, verdict, caption] of rows) expect(neverVerdict(mine, theirs, guess)).toEqual({ verdict, caption });
  });
});

describe('what a finished stack is worth and says', () => {
  const never = (n: number, called: boolean) => scoreNever(n,
    Array.from({ length: n }, (_, i) => entry('ada', i, 'have', called ? 'havent' : 'have')),
    Array.from({ length: n }, (_, i) => entry('bo', i, 'havent', 'have')), SEATS);
  it('pays by cards answered together', () => {
    expect([1, 5, 6, 8].map((n) => tierFor(never(n, true)))).toEqual(['quick', 'quick', 'standard', 'standard']);
  });
  it('tells the feed about new titles, or about calling everything', () => {
    const s = scoreWhich(steps(1), list('ada', ['ada']), list('bo', ['ada']), SEATS);
    expect([0, 1, 4].map((n) => feedFor(s, n))).toEqual([null, 'handed out a new title in Which Otter?', 'handed out 4 new titles in Which Otter?']);
    expect(feedFor(never(6, true), 0)).toBe('called every single one in Never Have I Otter');
    expect(feedFor(never(6, false), 0)).toBeNull();
    expect(feedFor(never(5, true), 0)).toBeNull();
  });
  it('sends one line home to Moonpath', () => {
    expect(handoffLine(never(4, true))).toBe('Matched on 0 of 4 in Never Have I Otter');
    expect(handoffLine(scoreWhich(steps(1), list('ada', ['ada']), list('bo', ['ada']), SEATS))).toBe('Matched on 1 of 1 in Which Otter?');
  });
});

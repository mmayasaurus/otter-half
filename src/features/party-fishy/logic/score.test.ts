import { describe, expect, it } from 'vitest';
import {
  barnaclePick, breakdown, feedText, handoffLine, playersOf, pointsFor, scoreFacts, scoreSolo, summaryLines, summaryTitle, tierFor, verdictFor,
} from './score';
import type { Entry } from './score';
import type { OptionId } from './types';

const facts = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `fsh-900${i}` }));
/** One member's entries: fakes for every fact, then picks. */
const entries = (fakes: (string | null)[], picks: (OptionId | null)[]): Entry[] => [
  ...fakes.map((fake, step) => ({ step, answer: fake === null ? null : { fake } })),
  ...picks.map((pick, i) => ({ step: fakes.length + i, answer: pick === null ? null : { pick } })),
];
const SEATS: [string, string] = ['aa', 'bb'];

describe('points', () => {
  it.each([
    ['T', 'T', 3, 3], ['T', 'P', 3, 0], ['T', 'D1', 2, 0], ['P', 'P', 1, 1], ['P', 'D0', 0, 1], ['D2', 'D0', 0, 0],
  ] as [OptionId, OptionId, number, number][])('%s against %s gives %i and %i', (x, y, px, py) => {
    expect(pointsFor(x, y)).toEqual([px, py]);
    expect(pointsFor(y, x)).toEqual([py, px]);
  });
});

describe('scoreFacts', () => {
  const x = entries(['one', 'same', null, 'four', 'five'], ['T', 'P', 'D0', 'T', null]);
  const y = entries(['uno', 'Same', 'tres', null, 'cinq'], ['T', 'D1', 'P', 'P', 'T']);
  const s = scoreFacts(facts(5), SEATS, x, y);
  it('adds up what counted', () => {
    expect(s).toMatchObject({ played: 4, pts: [7, 4], truths: [2, 1], landed: [2, 1], house: [1, 1], together: 1, winner: 0 });
    expect(s.rows.map((r) => r.counted)).toEqual([true, true, true, true, false]);
    expect(s.rows[1]).toMatchObject({ twin: true, xFake: 'same', yFake: 'Same' });
    expect(s.rows[4]).toMatchObject({ xPick: null, yPick: 'T', xPts: 0, yPts: 0 });
    expect(s.rows[2]!.xFake).toBeNull();
  });
  it('is the same story from the other seat', () => {
    const t = scoreFacts(facts(5), ['bb', 'aa'], y, x);
    expect(t).toMatchObject({ pts: [4, 7], truths: [1, 2], landed: [1, 2], house: [1, 1], together: 1, winner: 1, played: 4 });
  });
  it('never counts a resting fact, even one both had picked', () => {
    expect(scoreFacts(facts(5), SEATS, x, y, [0])).toMatchObject({ played: 3, together: 0, pts: [4, 1] });
  });
  it('calls equal points a draw, and copes with an unfinished round', () => {
    expect(scoreFacts(facts(1), SEATS, entries(['a'], ['T']), entries(['b'], ['T'])).winner).toBe('draw');
    expect(scoreFacts(facts(2), SEATS, entries(['a', 'b'], []), [])).toMatchObject({ played: 0, winner: 'draw' });
  });
  it('knows who played', () => {
    expect(playersOf(s)).toEqual(SEATS);
    expect(playersOf(scoreFacts(facts(1), SEATS, entries(['a'], ['T']), entries(['b'], [null])))).toEqual(['aa']);
  });
});

describe('words about a round', () => {
  it('has a verdict for every pair of picks', () => {
    expect(verdictFor('T', 'T', 'Sam').verdict).toBe('twin');
    expect(verdictFor('T', 'P', 'Sam')).toEqual({ verdict: 'split', caption: 'You found it, and Sam swallowed your fake.' });
    expect(verdictFor('T', 'D0', 'Sam').caption).toBe('You found it. Barnacle caught Sam.');
    for (const o of ['T', 'P', 'D1'] as const) expect(verdictFor('P', o, 'Sam')).toEqual({ verdict: 'discovery', caption: "Hook, line and sinker. That one was Sam's." });
    expect(verdictFor('D0', 'T', 'Sam').caption).toBe('Sam found it. Barnacle caught you.');
    expect(verdictFor('D0', 'P', 'Sam').verdict).toBe('split');
    expect(verdictFor('D0', 'D1', 'Sam').verdict).toBe('none');
  });
  it('breaks the points down', () => {
    expect(breakdown('T', 'T')).toBe('truth 2 · together 1');
    expect(breakdown('T', 'P')).toBe('truth 2 · fake landed 1');
    expect(breakdown('D0', 'P')).toBe('fake landed 1');
    expect(breakdown('D0', 'T')).toBe('');
  });
  it('sums the round up', () => {
    const s = scoreFacts(facts(3), SEATS, entries(['a', 'b', 'c'], ['T', 'D0', 'T']), entries(['d', 'e', 'f'], ['T', 'P', 'P']));
    expect(summaryTitle(s)).toBe('You found one truth together.');
    expect(summaryLines(s, ['Ann', 'Bo'], 1)).toEqual([
      'Bo: 3 points · Ann: 7 points', 'This round goes to Ann.', "Ann's fakes landed twice.", "Barnacle's decoys caught you once between you.",
    ]);
    expect(handoffLine(s)).toBe('Found 1 of 3 truths together in Fishy Facts');
    expect(feedText(s)).toBeNull();
  });
  it('is kind about nothing at all', () => {
    const none = scoreFacts(facts(1), SEATS, entries(['a'], [null]), entries(['b'], ['T']));
    expect(summaryTitle(none)).toBe('All skipped. Plenty more in the sea.');
    expect(summaryLines(none, ['Ann', 'Bo'], 0)).toEqual([]);
    expect(summaryTitle(scoreFacts(facts(1), SEATS, entries(['a'], ['D0']), entries(['b'], ['T'])))).toBe("Barnacle's decoys had a good night.");
  });
  it('posts a full house only', () => {
    const all: OptionId[] = ['T', 'T', 'T', 'T', 'T'];
    const five = entries(['a', 'b', 'c', 'd', 'e'], all);
    expect(feedText(scoreFacts(facts(5), SEATS, five, five))).toBe('found all five truths together in Fishy Facts');
    expect(feedText(scoreFacts(facts(3), SEATS, entries(['a', 'b', 'c'], ['T', 'T', 'T']), entries(['a', 'b', 'c'], ['T', 'T', 'T'])))).toBeNull();
  });
  it('pays by facts counted', () => { expect([0, 1, 2, 3, 5].map(tierFor)).toEqual(['none', 'quick', 'quick', 'standard', 'standard']); });
});

describe('Barnacle\'s Catch', () => {
  const run = [{ difficulty: 1 as const }, { difficulty: 2 as const }, { difficulty: 3 as const }];
  it('guesses the same on every look, and better at easy facts', () => {
    expect(barnaclePick('r', 1, 2)).toBe(barnaclePick('r', 1, 2));
    const hits = ([1, 2, 3] as const).map((d) => Array.from({ length: 400 }, (_, i) => barnaclePick(`r${i}`, 0, d)).filter((p) => p === 'T').length);
    expect(hits[0]).toBeGreaterThan(hits[1]!);
    expect(hits[1]).toBeGreaterThan(hits[2]!);
  });
  it('compares truths found on the facts I answered', () => {
    const b = run.map((f, i) => barnaclePick('r', i, f.difficulty) === 'T');
    const s = scoreSolo('r', run, ['T', 'T', 'T']);
    expect(s).toMatchObject({ me: 3, answered: 3, barnacle: b.filter(Boolean).length });
    expect(scoreSolo('r', run, [null, 'D0', null])).toMatchObject({ me: 0, answered: 1, barnacle: Number(b[1]), winner: b[1] ? 'house' : 'draw' });
    expect(scoreSolo('r', run, [null, null, null])).toEqual({ me: 0, barnacle: 0, answered: 0, winner: 'draw' });
  });
});

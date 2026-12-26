import { describe, expect, it } from 'vitest';
import {
  buoyStars, echoStars, followUpSeed, isScored, loudestSeed, playersOf, scoreBuoy, scoreEcho, scoreLine, showsStars, tierFor,
} from './score';
import type { Clues, Marks, WaveLine } from './types';

const LINES: WaveLine[] = Array.from({ length: 6 }, (_, i) => ({
  cardId: `swe-000${i + 1}`, source: 'pack', pack: 'everyday', left: `left ${i}`, right: `right ${i}`, giver: (i % 2) as 0 | 1,
}));
const TARGETS = [20, 30, 40, 50, 60, 70];
const CLUES: Clues = { 0: 'a', 1: 'b', 2: 'c', 3: 'd', 4: 'e', 5: 'f' };
const meta = { seats: ['a', 'b'] as [string, string], pace: 'async' as const };
const marks = (...d: (number | null)[]): Marks => Object.fromEntries(d.map((x, i) => [i, x === null ? null : TARGETS[i]! + x]));

describe('scoreLine', () => {
  it.each([[0, 4, 'on'], [4, 4, 'on'], [5, 3, 'wake'], [9, 3, 'wake'], [10, 2, 'ripple'], [14, 2, 'ripple'], [15, 0, 'open'], [50, 0, 'open']])(
    '%i apart gives %i (%s)', (d, points, band) => {
      expect(scoreLine(50, 50 + d)).toMatchObject({ d, points, band, side: d === 0 ? 'on' : 'right' });
      expect(scoreLine(50, 50 - d)).toMatchObject({ d, points, band, side: d === 0 ? 'on' : 'left' });
    });
  it('works at both ends of the line', () => {
    expect(scoreLine(5, 0)).toMatchObject({ d: 5, points: 3 });
    expect(scoreLine(95, 100)).toMatchObject({ d: 5, points: 3 });
    expect(scoreLine(95, 0)).toMatchObject({ d: 95, points: 0 });
  });
});

describe('stars', () => {
  it('ask 12, 16 and 20 of a full run', () => {
    expect([11, 12, 15, 16, 19, 20, 24].map((p) => buoyStars(p, 6))).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
  it('scale with the number of lines', () => {
    const edges = [[2, 3, 4], [4, 6, 7], [6, 8, 10], [8, 11, 14], [10, 14, 17], [12, 16, 20]];
    edges.forEach((e, i) => {
      expect(e.map((p) => buoyStars(p, i + 1))).toEqual([1, 2, 3]);
      expect(e.map((p) => buoyStars(p - 1, i + 1))[0]).toBe(0);
    });
    expect(buoyStars(0, 0)).toBe(0);
  });
  it('ask 4, 7 and 10 of five seeds', () => {
    expect([3, 4, 6, 7, 9, 10, 15].map((e) => echoStars(e, 5))).toEqual([0, 1, 1, 2, 2, 3, 3]);
    expect([3, 5, 6].map((e) => echoStars(e, 3))).toEqual([1, 2, 3]);
    expect([4, 6, 8].map((e) => echoStars(e, 4))).toEqual([1, 2, 3]);
    expect(echoStars(0, 0)).toBe(0);
  });
});

describe('scoreBuoy', () => {
  it('adds up a full run', () => {
    const s = scoreBuoy(LINES, TARGETS, CLUES, marks(0, 5, 10, 20, 4, -20), meta);
    expect(s).toMatchObject({ scored: 6, points: 4 + 3 + 2 + 0 + 4 + 0, of: 24, stars: 1, onBuoy: 2, openWater: 2, widest: 3, full: true });
    expect(s.rows[5]).toMatchObject({ target: 70, mark: 50, d: 20, points: 0, clue: 'f' });
  });
  it('leaves passed and resting lines out and shrinks the maximum', () => {
    const s = scoreBuoy(LINES, TARGETS, { ...CLUES, 0: null }, marks(0, null, 0, 0, 0, 0), { ...meta, resting: new Set([5]) });
    expect(s).toMatchObject({ scored: 3, points: 12, of: 12, full: false });
    expect(s.rows.map(isScored)).toEqual([false, false, true, true, true, false]);
    expect(s.rows[5]).toMatchObject({ clue: null, mark: null });
    expect(s.widest).toBeUndefined();
  });
  it('copes with a run where every line was passed', () => {
    expect(scoreBuoy(LINES, TARGETS, {}, {}, meta)).toMatchObject({ scored: 0, points: 0, of: 0, stars: 0, full: false });
  });
  it('asks about nothing when even the widest line was on the buoy', () => {
    expect(scoreBuoy(LINES, TARGETS, CLUES, marks(4, 0, 0, 0, 0, 0), meta).widest).toBeUndefined();
    expect(scoreBuoy(LINES, TARGETS, CLUES, marks(5, 0, 0, 0, 0, 0), meta).widest).toBe(0);
  });
});

describe('scoreEcho', () => {
  const words = ['sea', 'bread', 'storm', 'attic', 'key'];
  const echo = (x: (string[] | null)[], y: (string[] | null)[], resting?: Set<number>) => scoreEcho(words, x, y, { seats: ['a', 'b'], resting });
  it('counts echoes and triples over the seeds both answered', () => {
    const s = echo([['a', 'b', 'c'], ['a'], null, ['x'], ['q']], [['c', 'b', 'a'], ['a', 'z'], ['a'], ['y'], ['r']]);
    expect(s).toMatchObject({ answered: 4, echoes: 4, of: 12, triples: 1, full: false, stars: 1 });
    expect(followUpSeed(s)).toBe(3);
    expect(loudestSeed(s)).toBe('sea');
  });
  it('falls back to a single echo for the question, then to none', () => {
    const one = echo([['a', 'b'], ['a'], ['b'], ['c'], ['d']], [['a', 'b'], ['a'], ['b'], ['c'], ['d']]);
    expect(one.full).toBe(true);
    expect(followUpSeed(one)).toBe(1);
    const all = echo(words.map(() => ['a', 'b']), words.map(() => ['a', 'b']));
    expect(followUpSeed(all)).toBeUndefined();
    expect(loudestSeed(echo(words.map(() => ['a']), words.map(() => ['b'])))).toBeUndefined();
  });
  it('leaves a resting seed out for both', () => {
    const s = echo(words.map(() => ['a']), words.map(() => ['a']), new Set([1]));
    expect(s).toMatchObject({ answered: 4, echoes: 4, of: 12 });
    expect(s.rows[1]).toMatchObject({ x: null, y: null, pairs: [] });
  });
});

describe('tierFor', () => {
  const run = (n: number) => scoreBuoy(LINES, TARGETS, Object.fromEntries(Object.entries(CLUES).slice(0, n)), marks(0, 0, 0, 0, 0, 0), meta);
  it('follows the reward table', () => {
    expect(tierFor(run(6), true)).toEqual({ tier: 'standard', outcome: { kind: 'coop', stars: 3, best: true } });
    expect(tierFor(run(4), false)).toEqual({ tier: 'standard', outcome: { kind: 'shared' } });
    expect(tierFor(run(3), false)).toEqual({ tier: 'quick', outcome: { kind: 'shared' } });
    expect(tierFor(run(0), false)).toEqual({ tier: 'none', outcome: { kind: 'shared' } });
    const five = scoreEcho(['a', 'b', 'c', 'd', 'e'], Array(5).fill(['q']), Array(5).fill(['r']), { seats: ['a', 'b'] });
    expect(tierFor(five, false)).toEqual({ tier: 'standard', outcome: { kind: 'coop', stars: 0, best: false } });
    const two = scoreEcho(['a', 'b'], [['q'], ['q']], [['r'], ['r']], { seats: ['a', 'b'] });
    expect(tierFor(two, false).tier).toBe('quick');
    expect([showsStars(run(3)), showsStars(run(4)), showsStars(two), showsStars(five)]).toEqual([false, true, false, true]);
  });
  it('names who took part', () => {
    expect(playersOf(run(6))).toEqual(['a', 'b']);
    expect(playersOf(scoreBuoy(LINES, TARGETS, { 0: 'a' }, {}, meta))).toEqual(['a']);
    expect(playersOf(scoreEcho(['a'], [null], [['r']], { seats: ['a', 'b'] }))).toEqual(['b']);
  });
});

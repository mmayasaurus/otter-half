import { describe, expect, it } from 'vitest';
import { isIllegalMove } from '@/core/match/game';
import { createRng } from '@/core/match/rng';
import { replay, testGame } from '@/core/match/testing';
import { checkCopy } from '@/kits/party-play-kit';
import { DRAWER, GUESSER, doodleGame, guessProblem, initialState, legalMoves, noticeOf, reduceRound, worthOf } from './game';
import type { RoundConfig, RoundMove, RoundState, Tier } from './types';
import { veil, veilAlts } from './veil';

const make = (word: string, tier: Tier = 2, alts: string[] = [], extra: Partial<RoundConfig> = {}): RoundConfig => ({
  v: 1, rid: 'round-key', kind: 'ink', pace: 'async', tier, source: 'pack',
  a: veil(word, 'round-key'), alts: veilAlts(alts, 'round-key'), ink: { coll: 'c', id: 'i' }, ...extra,
});
const play = (s: RoundState, ...moves: RoundMove[]): RoundState =>
  moves.reduce((at, m, i) => reduceRound(at, m, GUESSER, { rng: createRng(`t${i}`), now: 1000 + i }), s);
const guess = (text: string): RoundMove => ({ t: 'guess', text });
const refusal = (fn: () => unknown): string => {
  try { fn(); } catch (e) { if (isIllegalMove(e)) return e.message; throw e; }
  return '';
};

describe('a round', () => {
  const s = initialState(make('lighthouse', 3, ['beacon']));

  it('is solved on the first, second or third guess', () => {
    for (const misses of [[], ['horse'], ['horse', 'boat']]) {
      const end = play(s, ...misses.map(guess), guess(' The Lighthouse '));
      expect(end.outcome).toBe('solved');
      expect(end.points).toBe(3);
      expect(end.guesses.at(-1)).toEqual({ text: 'The Lighthouse', verdict: 'hit', at: 1000 + misses.length });
    }
  });
  it('takes accents, plurals, typos and alternates as hits', () => {
    for (const g of ['LIGHTHOUSE', 'light house', 'lighthouses', 'lihgthouse', 'líghthouse', 'beacon']) expect(play(s, guess(g)).outcome, g).toBe('solved');
  });
  it('ends after three guesses that are not hits, warm ones included', () => {
    const end = play(s, guess('horse'), guess('house light tower'), guess('light'));
    expect(end.guesses.map((g) => g.verdict)).toEqual(['miss', 'miss', 'warm']);
    expect(end).toMatchObject({ outcome: 'missed', points: 0 });
  });
  it('refuses empty, repeated and endless guesses without using one', () => {
    const one = play(s, guess('horse'));
    expect(refusal(() => play(one, guess('A Horse')))).toBe('You already tried that one.');
    expect(refusal(() => play(one, guess('  ')))).toBe('Type a guess first.');
    expect(refusal(() => play(one, guess('?!')))).toBe('Type a guess first.');
    expect(refusal(() => play(one, guess('x'.repeat(41))))).toContain('40');
    expect(one.guesses).toHaveLength(1);
    expect(guessProblem(one, 'boat')).toBeNull();
  });
  it('hints the first letter, then a seeded other one, then no more', () => {
    const two = play(s, { t: 'hint' }, { t: 'hint' });
    expect(two.hints[0]).toBe(0);
    expect(two.hints[1]).toBeGreaterThan(0);
    expect(play(s, { t: 'hint' }, { t: 'hint' }).hints).toEqual(two.hints);
    expect(refusal(() => play(two, { t: 'hint' }))).toBe('No hints left.');
    expect(refusal(() => play(initialState(make('sun')), { t: 'hint' }))).toBe('No hints left.');
  });
  it('is worth its tier minus the hints, never less than nothing', () => {
    for (const tier of [1, 2, 3] as const) {
      for (const hints of [0, 1, 2]) {
        const start = initialState(make('lighthouse', tier));
        const at = play(start, ...Array.from({ length: hints }, () => ({ t: 'hint' }) as const));
        expect(worthOf(at)).toBe(Math.max(0, tier - hints));
        expect(play(at, guess('lighthouse')).points).toBe(Math.max(0, tier - hints));
      }
    }
  });
  it('can be passed or dropped', () => {
    expect(play(s, { t: 'pass' })).toMatchObject({ outcome: 'passed', points: 0 });
    expect(play(s, { t: 'drop' })).toMatchObject({ outcome: 'dropped', points: 0 });
  });
  it('refuses the drawer, and everyone once it is over', () => {
    expect(refusal(() => reduceRound(s, { t: 'pass' }, DRAWER, { rng: createRng('x'), now: 1 }))).toBe('Only the guesser moves.');
    expect(refusal(() => play(s, { t: 'pass' }, { t: 'pass' }))).toBe('This round is over.');
    expect(legalMoves(s, DRAWER)).toEqual([]);
  });
});

describe('the Match kit game', () => {
  it('holds the kit invariants', () => {
    const report = testGame(doodleGame, {
      randomPlayouts: 200,
      config: [make('traffic jam'), make('kite', 1, [], { kind: 'clue', clue: ['wind', 'string'] })],
    });
    expect(report.playouts).toBe(200);
    expect(report.coopWins).toBeGreaterThan(20);
    expect(report.coopLosses).toBeGreaterThan(20);
  });
  it('pays, counts and posts nothing by itself, and never says the word', () => {
    expect(doodleGame).toMatchObject({ feed: false, stats: false, collection: 'party-doodle.matches' });
    expect(Object.values({ ...doodleGame.rewardRules, aiWin: 0 }).every((v) => v === 0)).toBe(true);
    const m = replay(doodleGame, [[0, guess('horse')]], { config: make('lighthouse') });
    expect(JSON.stringify(m)).not.toContain('lighthouse');
    expect(doodleGame.summary?.(m.state)).toBe('2 guesses left');
  });
  it('words its notices without the word or the outcome, and says nothing about a dropped round', () => {
    const config = make('lighthouse');
    const ctx = { from: { id: 'mia', name: 'Mia' }, config, status: 'finished' as const, standard: { title: 'the kit' } };
    const open = initialState(config);
    const solved = play(open, guess('lighthouse'));
    const missed = play(open, { t: 'pass' });
    const start = noticeOf({ ...ctx, event: 'start', state: open, status: 'active' });
    expect(start?.title).toBe('Mia drew you a doodle');
    expect(noticeOf({ ...ctx, event: 'start', state: open, status: 'active', config: make('lighthouse', 2, [], { pace: 'live' }) })?.title).toBe('Mia is drawing you a doodle');
    expect(noticeOf({ ...ctx, event: 'over', state: solved })).toEqual(noticeOf({ ...ctx, event: 'over', state: missed }));
    expect(noticeOf({ ...ctx, event: 'over', state: play(open, { t: 'drop' }) })).toBeNull();
    expect(noticeOf({ ...ctx, event: 'over', state: solved, config: make('lighthouse', 2, [], { pace: 'live' }) })).toBeNull();
    expect(noticeOf({ ...ctx, event: 'over', state: open, status: 'abandoned' })).toEqual({ title: 'the kit' });
    for (const n of [start, noticeOf({ ...ctx, event: 'over', state: solved })]) {
      expect(JSON.stringify(n)).not.toMatch(/lighthouse|solved/i);
      expect(checkCopy(`${n!.title}. ${n!.body}`)).toEqual([]);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { isIllegalMove } from '@/core/match/game';
import { testGame } from '@/core/match/testing';
import { checkCopy } from '@/kits/party-play-kit';
import { GUESSER, MAKER, gameMove, glyphGame, noticeOf, pointsFor, triesText, worthNow } from './game';
import { shapeOf } from './guess';
import type { GlyphConfig, GlyphMove, GlyphState, Tier } from './types';
import { coverSecret } from './veil';

const config = (value: Tier = 3, spares: string[] = ['🌙', '💤'], a = 'stealing the blankets'): GlyphConfig => ({
  rid: 'r1', value, cat: 'us', src: 'card', glyph: ['🛏️', '🕵️', '🏃'], shape: shapeOf(a), veil: coverSecret({ a, spares, alts: ['blanket thief'] }, 'r1'),
});
const start = (c = config()): GlyphState => ({ ...c, guesses: [], spares: [], outcome: null, points: 0 });
const play = (s: GlyphState, ...moves: (GlyphMove | string)[]): GlyphState => moves.reduce<GlyphState>((now, m, i) =>
  gameMove(now, typeof m === 'string' ? { k: 'guess', t: m } : m, GUESSER, { now: 100 + i }), s);
const refusal = (f: () => unknown): string => {
  try { f(); } catch (e) { if (isIllegalMove(e)) return e.message; throw e; }
  return 'played';
};

describe('gameMove', () => {
  it('pays 3, 2, 1 for a hard one and 1, 1, 1 for an easy one', () => {
    const at = (v: Tier) => [0, 1, 2].map((n) => play(start(config(v)), ...['red fox', 'blue fox'].slice(0, n), 'stealing blankets').points);
    expect(at(3)).toEqual([3, 2, 1]);
    expect(at(2)).toEqual([2, 1, 1]);
    expect(at(1)).toEqual([1, 1, 1]);
    expect(pointsFor(3, 2)).toBe(1);
    expect(worthNow(play(start(), 'red fox'))).toBe(2);
  });
  it('releases one spare per miss, in order', () => {
    const s = play(start(), 'red fox');
    expect(s.spares).toEqual(['🌙']);
    expect(play(s, 'blue fox').spares).toEqual(['🌙', '💤']);
    expect(play(start(config(3, ['🌙'])), 'red fox', 'blue fox').spares).toEqual(['🌙']);
    expect(play(start(config(3, [])), 'red fox', 'blue fox').spares).toEqual([]);
  });
  it('ends with nothing after three misses, when stumped and when dropped', () => {
    const s = play(start(), 'red fox', 'blue fox', 'green fox');
    expect([s.outcome, s.points, s.spares.length]).toEqual(['missed', 0, 2]);
    expect(play(start(), { k: 'stumped' }).outcome).toBe('stumped');
    expect(play(start(), { k: 'drop' }).outcome).toBe('dropped');
  });
  it('is solved once every word has been said, on tries two and three', () => {
    expect(play(start(), 'stealing pillows', 'warm blankets')).toMatchObject({ outcome: 'solved', points: 2 });
    expect(play(start(), 'stealing pillows', 'red fox', 'warm blankets')).toMatchObject({ outcome: 'solved', points: 1 });
  });
  it('takes an alternate', () => expect(play(start(), 'the blanket thief').outcome).toBe('solved'));
  it('refuses empty and repeated guesses without using a try', () => {
    const s = play(start(), 'red fox');
    expect(refusal(() => play(s, '  ?! '))).toBe('Type a guess first.');
    expect(refusal(() => play(s, 'The RED  fox!'))).toBe('You tried that one already.');
    expect(s.guesses).toHaveLength(1);
  });
  it('refuses the maker, a finished glyph and one that cannot be read', () => {
    expect(isIllegalMove((() => { try { gameMove(start(), { k: 'stumped' }, MAKER, { now: 1 }); } catch (e) { return e; } return null; })())).toBe(true);
    expect(refusal(() => play(start(), { k: 'stumped' }, 'red fox'))).toBe('This glyph is finished.');
    expect(refusal(() => play({ ...start(), veil: 'v1.nope' }, 'red fox'))).toBe('This glyph has faded.');
  });
  it('cuts a long guess, tidies spaces and leaves its input alone', () => {
    const s = start();
    const copy = structuredClone(s);
    expect(Array.from(play(s, `red   ${'x'.repeat(60)}`).guesses[0]!.t)).toHaveLength(40);
    expect(play(s, ' red   fox ').guesses).toEqual([{ t: 'red fox', at: 100 }]);
    expect(s).toEqual(copy);
  });
});

describe('the game', () => {
  it('survives random playouts', () => {
    const r = testGame(glyphGame, { config: [config(1), config(2, []), config(3)], randomPlayouts: 120 });
    expect(r.unfinished).toBe(0);
    expect(r.coopWins).toBeGreaterThan(0);
    expect(r.coopLosses).toBeGreaterThan(0);
  });
  it('says nothing about the phrase in clear before the end', () => {
    const s = play(start(), 'red fox');
    expect(JSON.stringify({ ...s, guesses: [] })).not.toMatch(/steal|blanket|💤/);
    expect(triesText(1)).toBe('1 try left');
    expect(glyphGame.summary?.(s)).toBe('2 tries left');
  });
  it('sends quiet notices', () => {
    const from = { id: 'm', name: 'Kelp' } as never;
    const standard = { title: 'kit' } as never;
    const base = { from, standard, status: 'active' as const, state: start() };
    expect(noticeOf({ ...base, event: 'start' })?.title).toBe('Kelp sent you a glyph');
    expect(noticeOf({ ...base, event: 'over', status: 'finished', state: play(start(), { k: 'drop' }) })).toBeNull();
    expect(noticeOf({ ...base, event: 'over', status: 'finished', state: { ...play(start(), { k: 'stumped' }), set: 's' } })).toBeNull();
    expect(noticeOf({ ...base, event: 'over', status: 'abandoned' })).toBe(standard);
    const back = noticeOf({ ...base, event: 'over', status: 'finished', state: play(start(), { k: 'stumped' }) })!;
    expect(checkCopy(`${back.title} ${back.body}`)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { quiz } from '../content/fuzzies';
import type { FloatAnswer, Rating, Three } from '../types';
import { buildWarm, discoveriesOf, fuzzyChats, shownOf, topSet } from './fuzzies';

const G = quiz.gestures;
const ids = G.map((g) => g.id);
const all = (v: Rating): Record<string, Rating> => Object.fromEntries(ids.map((id) => [id, v]));
const rate = (r: Record<string, Rating>, own?: string): FloatAnswer => ({ k: 'rate', r, ...(own ? { own } : {}) });
const guess = (...top: Three): FloatAnswer => ({ k: 'guess', top });

describe('the top set', () => {
  it('copes with nothing, one, everything and all zeros', () => {
    expect(topSet(G, {})).toEqual([]);
    expect(topSet(G, { ears: 3 })).toEqual(['ears']);
    expect(topSet(G, { ears: 1 })).toEqual([]);
    expect(topSet(G, all(3))).toEqual(ids);
    expect(topSet(G, all(0))).toEqual([]);
  });
  it('takes everything tied for third, best first, then the usual order', () => {
    expect(topSet(G, { note: 3, drink: 2, ears: 3, hands: 2, told: 1 })).toEqual(['ears', 'note', 'drink', 'hands']);
    expect(topSet(G, { note: 3, drink: 2, ears: 3, hands: 3, told: 2 })).toEqual(['ears', 'hands', 'note']);
  });
  it('never goes below Lovely', () => { expect(topSet(G, { note: 3, drink: 1, ears: 1, hands: 1 })).toEqual(['note']); });
});

describe('both together', () => {
  const warm = buildWarm(G, {
    A: { rate: rate({ drink: 3, ears: 3, hands: 3, told: 0, chore: 1 }), guess: guess('note', 'room', 'phone') },
    B: { rate: rate({ note: 3, room: 2, silly: 2, phone: 0 }, ' a good stone '), guess: guess('drink', 'told', 'chore') },
  }, 'seed');
  it('keeps only guesses that landed', () => {
    expect(warm.A!.guess).toEqual(['note', 'room']);
    expect(warm.B!.guess).toEqual(['drink']);
    expect(warm.B!.own).toBe('a good stone');
  });
  it('keeps no trace of a low rating or a missed guess', () => {
    for (const gone of ['told', 'chore', 'phone']) expect(JSON.stringify(warm)).not.toContain(gone);
  });
  it('finds at most two new discoveries each', () => {
    expect(discoveriesOf(warm.A!, warm.B!)).toEqual(['ears', 'hands']);
    expect(discoveriesOf(warm.B!, warm.A!)).toEqual(['silly']);
    expect(discoveriesOf({ top: ids }, { top: [], guess: [] })).toHaveLength(2);
  });
  it('gives each one thing to try, from the discoveries when there are any', () => {
    expect(['ears', 'hands']).toContain(warm.B!.tryId);
    expect(warm.A!.tryId).toBe('silly');
  });
  it('chats about discoveries first, taking turns', () => {
    expect(fuzzyChats(warm)).toEqual([{ gesture: 'ears', whose: 'A' }, { gesture: 'silly', whose: 'B' }, { gesture: 'hands', whose: 'A' }]);
  });
});

describe('when something was skipped', () => {
  it('makes no discoveries without a guess', () => {
    const warm = buildWarm(G, { A: { rate: rate(all(3)), guess: null }, B: { rate: null, guess: null } }, 's');
    expect(warm.B).toEqual({ top: [], tryId: warm.B!.tryId });
    expect('guess' in warm.B!).toBe(false);
    expect(discoveriesOf(warm.A!, warm.B!)).toEqual([]);
    expect(warm.A!.tryId).toBeUndefined();
    expect(ids.slice(0, 5)).toContain(warm.B!.tryId);
    expect(shownOf(warm.A!)).toHaveLength(5);
    expect(fuzzyChats(warm)).toEqual([{ gesture: 'drink', whose: 'A' }]);
  });
  it('tells a guess that landed nowhere from no guess', () => {
    const warm = buildWarm(G, { A: { rate: rate({ drink: 3 }), guess: null }, B: { rate: null, guess: guess('told', 'room', 'note') } }, 's');
    expect(warm.B!.guess).toEqual([]);
    expect(discoveriesOf(warm.A!, warm.B!)).toEqual(['drink']);
  });
});

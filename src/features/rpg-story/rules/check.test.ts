import { describe, expect, it } from 'vitest';
import { FRAY } from '../types';
import type { Draft } from '../types';
import { A, B, CAST, SEED, SOLO, castHero, page } from '../testkit';
import { mayLend, mayRoll, mayTry, modifierParts, oddsFor, rollDraft, trueWordFor } from './check';

const beat = { id: 'ck', ord: 5, trait: 'wits', difficulty: 1 } as const;
const draft = (over: Partial<Draft> = {}): Draft => ({ beat: 'ck', visit: 0, hero: A, by: A, paw: null, grit: 0, ...over });
const roll = (d: Draft, more: object = {}) => rollDraft({ page: page(), draft: d, beat, seed: SEED, paws: 3, grit: 1, ...more });

describe('who', () => {
  it('may try: my own hero, and the other one only when nobody is there to', () => {
    expect(mayTry(CAST, A, [A, B])).toEqual([A]);
    expect(mayTry(CAST, A, [A])).toEqual([A, B]);
    expect(mayTry(SOLO, A, [A])).toEqual([A, FRAY]);
    expect(mayTry(SOLO, A, [A, B])).toEqual([A, FRAY]);
  });
  it('may lend a paw', () => {
    expect(mayLend(draft(), B, [A, B], 1)).toBe(true); // my partner is here
    expect(mayLend(draft(), A, [A, B], 1)).toBe(false); // never the one attempting
    expect(mayLend(draft(), B, [A], 1)).toBe(false); // alone: no paw
    expect(mayLend(draft({ hero: B }), A, [A], 1)).toBe(true); // I attempt with the absent hero
    expect(mayLend(draft({ hero: FRAY }), A, [A], 1)).toBe(true);
    expect(mayLend(draft(), B, [A, B], 0)).toBe(false);
    expect(mayLend(draft({ paw: B }), B, [A, B], 0)).toBe(true); // may always take it back
  });
  it('may roll: the volunteer, or anybody once that one has left', () => {
    expect([mayRoll(draft(), A, [A, B]), mayRoll(draft(), B, [A, B]), mayRoll(draft(), B, [B])]).toEqual([true, false, true]);
  });
});

describe('the dice', () => {
  it('do not depend on paws, Grit or the order anybody toggled things', () => {
    const plain = roll(draft());
    const helped = roll(draft({ paw: B, grit: 1 }));
    expect(helped.dice.slice(0, 2)).toEqual(plain.dice);
    expect([plain.dice.length, helped.dice.length]).toEqual([2, 3]);
    expect(helped.kept).toEqual([...helped.dice].sort((x, y) => y - x).slice(0, 2));
    expect(roll(draft())).toEqual(plain);
    expect(roll(draft({ hero: B })).dice).not.toEqual(roll(draft({ visit: 1, hero: B })).dice);
  });
  it('ignore a paw or Grit that is not there to spend', () => {
    const m = roll(draft({ paw: B, grit: 1 }), { paws: 0, grit: 0 });
    expect([m.paw, m.grit, m.dice.length]).toEqual([undefined, 0, 2]);
    expect(roll(draft({ paw: A })).paw).toBeUndefined();
  });
  it('add gear, Knacks and one true word', () => {
    const geared = page({ cast: [castHero(A, 'Moss', { plus: { ...CAST[0].plus, wits: [0, 1] } }), CAST[1]] });
    const base = { draft: draft({ paw: B }), beat, seed: SEED, paws: 1, grit: 0 };
    const m = rollDraft({ ...base, page: geared, buffs: ['straight-story'] });
    expect(m.bonus).toBe(2);
    expect(trueWordFor({ marks: [{ ...m, beat: 'ck', visit: 0, at: 1 }] }, ['straight-story'])).toBe(0);
    expect(oddsFor(geared.cast, 'a', beat, { paw: true, grit: 0, trueWord: 1 }).modifier).toBe(m.total - m.kept[0] - m.kept[1]);
  });
  it('explain a modifier so that the parts add up', () => {
    const p = modifierParts({ trait: 6, difficulty: 0, grit: 1, bonus: 2, kept: [6, 6], total: 18 });
    expect(p.trait + p.difficulty + p.grit + p.bonus + p.rest).toBe(p.modifier);
  });
  it('match the worked example of the spec: Wits 2, difficulty 1, paw lent', () => {
    expect(oddsFor(CAST, 'a', beat, { paw: true, grit: 0, trueWord: 0 }).odds).toEqual({ setback: 11, mixed: 37, clean: 32, flourish: 20 });
  });
});

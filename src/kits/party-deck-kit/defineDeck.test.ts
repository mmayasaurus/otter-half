import { describe, expect, it, vi } from 'vitest';
import { bucketsOf, customRate, defineDeck, definedMaxLen, knownDecks, moduleOf, spacingOf, watchDecks } from './defineDeck';
import type { DeckDef, PackDef } from './types';

const pack = (extra: Partial<PackDef<unknown>> = {}): PackDef<unknown> =>
  ({ id: 'core', title: 'Core', blurb: '', kind: 'core', maxHeat: 1, count: 10, load: async () => [], ...extra });
const def = (extra: Partial<DeckDef<unknown>> = {}): DeckDef<unknown> => ({ id: 'party-x.deck', title: 'X', packs: [pack()], ...extra });

describe('defineDeck', () => {
  it('fills in defaults', () => {
    const d = defineDeck(def()).def;
    expect(spacingOf(d)).toEqual({ noRepeatCategory: true, noConsecutiveDive: true, wildcardEvery: undefined });
    expect([bucketsOf(d), bucketsOf({ ...d, packs: [pack({ count: 251 })] }), bucketsOf({ ...d, buckets: 4 })]).toEqual([1, 2, 4]);
    expect([customRate(d), customRate({ ...d, custom: { rate: 1, fromCustom: () => ({ id: '', depth: 1, heat: 0 }) } })]).toEqual([8, 3]);
    expect(moduleOf(d.id)).toBe('party-x');
    defineDeck(def({ id: 'party-x.short', custom: { maxLen: 30, fromCustom: () => ({ id: '', depth: 1, heat: 0 }) } }));
    expect(definedMaxLen('party-x.short')).toBe(30);
  });
  it.each<[string, Partial<DeckDef<unknown>>]>([
    ['no packs', { packs: [] }],
    ['duplicate pack ids', { packs: [pack(), pack()] }],
    ['an id without a module', { id: 'deck' }],
    ['an id with capitals', { id: 'party-x.Deck' }],
    ['an id over 40 characters', { id: `party-x.${'a'.repeat(40)}` }],
    ['a warm pack that is not 2', { packs: [pack({ kind: 'warm', maxHeat: 1 })] }],
    ['a hot pack that is not 3', { packs: [pack({ kind: 'hot', maxHeat: 2 })] }],
    ['a core pack above 1', { packs: [pack({ maxHeat: 2 })] }],
    ['a cadence below 2', { spacing: { wildcardEvery: [1, 3] } }],
    ['a cadence backwards', { spacing: { wildcardEvery: [5, 4] } }],
  ])('refuses %s', (_name, bad) => expect(() => defineDeck(def(bad))).toThrow(/defineDeck/));
});

it('keeps a list of every deck defined, stable until there is another', () => {
  const heard = vi.fn();
  const off = watchDecks(heard);
  const one = defineDeck(def({ id: 'party-x.one' }));
  const list = knownDecks();
  expect(list).toContain(one);
  expect(knownDecks()).toBe(list);
  const again = defineDeck(def({ id: 'party-x.one', title: 'Again' })); // the same module evaluated twice
  expect(knownDecks().filter((d) => d.def.id === 'party-x.one')).toEqual([again]);
  expect(heard).toHaveBeenCalledTimes(2);
  off();
  expect(() => defineDeck(def({ packs: [] }))).toThrow();
  defineDeck(def({ id: 'party-x.two' }));
  expect(heard).toHaveBeenCalledTimes(2);
});

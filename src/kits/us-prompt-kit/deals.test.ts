import { describe, expect, it } from 'vitest';
import { baseId, holdId, memberTag, pactId, released, resolveDeal, shardOf, slotOf, swapId } from './deals';
import type { DealDoc, MemberTag, ReleasedDoc } from './deals';
import { prompt } from './fixtures';
import { seeded } from './seeded';
import type { DealtCardData } from './types';

const slot = 'us-x.2026-12-25';
const card = (id: string): DealtCardData => ({ prompt: prompt(id), source: 'pack' });
type D = { id: string; data: DealDoc };
const base = (tag: MemberTag, at: number, ...ids: string[]): D => ({
  id: baseId(slot, tag), data: { k: 'base', slot, at, seed: 's', cap: 2, recycled: false, cards: ids.map(card), madeWith: { setting: 'any' } },
});
const swap = (tag: MemberTag, at: number, from: string, to: string, gen = 1, index = 0): D => ({
  id: swapId(slot, index, gen, tag), data: { k: 'swap', slot, index, at, replaces: from, card: card(to) },
});
const hold = (tag: MemberTag, at: number, promptId: string, index = 0): D => ({
  id: holdId(slot, index, tag), data: { k: 'hold', slot, index, at, promptId },
});
const ids = (docs: D[]) => resolveDeal(slot, docs).cards.map((c) => c.card.prompt.id);

describe('names', () => {
  it('builds slots and shards', () => {
    expect(slotOf({ scope: 'us-x', day: '2026-12-25' })).toBe(slot);
    expect(slotOf({ scope: 'us-x', day: '2026-12-25', n: '2' })).toBe(`${slot}.2`);
    expect(() => slotOf({ scope: 'x'.repeat(40), day: '2026-12-25' })).toThrow();
    expect(() => slotOf({ scope: 'a b', day: '2026-12-25' })).toThrow();
    expect(shardOf({ day: '2026-12-25' })).toBe('us-prompt-kit.deals.2026-12');
  });
  it('tags the earlier joiner a, ties by id, a lone member a', () => {
    const two = [{ id: 'z', joinedAt: 1 }, { id: 'c', joinedAt: 2 }];
    expect([memberTag('z', two), memberTag('c', two)]).toEqual(['a', 'b']);
    const tie = [{ id: 'z', joinedAt: 1 }, { id: 'c', joinedAt: 1 }];
    expect([memberTag('z', tie), memberTag('c', tie)]).toEqual(['b', 'a']);
    expect(memberTag('z', [two[0]!])).toBe('a');
  });
});

describe('resolveDeal', () => {
  it('has nothing to say about an empty slot', () => {
    expect(resolveDeal(slot, [])).toMatchObject({ base: null, cards: [], pact: { agreed: false } });
  });
  it('follows a chain of swaps', () => {
    const r = resolveDeal(slot, [base('a', 10, 'p'), swap('a', 20, 'p', 'q'), swap('b', 30, 'q', 'r', 2)]);
    expect(r.cards[0]).toMatchObject({ chain: 2, swapsLeft: 1, held: false, at: 30 });
    expect(r.cards[0]!.card.prompt.id).toBe('r');
    expect(r.passed).toEqual(['p', 'q']);
    expect(r.everInSlot).toEqual(['p', 'q', 'r']);
  });
  it('collapses two simultaneous swaps into the earlier one', () => {
    expect(ids([base('a', 10, 'p'), swap('a', 21, 'p', 'q'), swap('b', 20, 'p', 'r')])).toEqual(['r']);
    expect(ids([base('a', 10, 'p'), swap('a', 20, 'p', 'q'), swap('b', 20, 'p', 'r')])).toEqual(['q']);
  });
  it('ignores a swap made after a hold, and keeps one made before it', () => {
    expect(ids([base('a', 10, 'p'), hold('b', 20, 'p'), swap('a', 25, 'p', 'q')])).toEqual(['p']);
    const r = resolveDeal(slot, [base('a', 10, 'p'), swap('a', 15, 'p', 'q'), hold('b', 20, 'p')]);
    expect(r.cards[0]!.card.prompt.id).toBe('q');
    expect(r.cards[0]!.held).toBe(false);
  });
  it('prefers a held base to an earlier unheld one, then the earlier hold, then the earlier base', () => {
    expect(ids([base('a', 10, 'p'), base('b', 12, 'q')])).toEqual(['p']);
    expect(ids([base('a', 10, 'p'), base('b', 12, 'q'), hold('b', 20, 'q')])).toEqual(['q']);
    expect(ids([base('a', 10, 'p'), base('b', 12, 'q'), hold('a', 30, 'p'), hold('b', 20, 'q')])).toEqual(['q']);
    expect(ids([base('b', 10, 'q'), base('a', 10, 'p')])).toEqual(['p']);
  });
  it('treats identical proposals as interchangeable', () => {
    const rest = [swap('b', 30, 'p', 'q'), hold('a', 40, 'q')];
    const one = resolveDeal(slot, [base('a', 10, 'p'), ...rest]);
    const two = resolveDeal(slot, [base('b', 12, 'p'), ...rest]);
    expect(two.cards).toEqual(one.cards);
    expect(resolveDeal(slot, [base('a', 10, 'p'), base('b', 12, 'p'), ...rest]).cards).toEqual(one.cards);
  });
  it('a swap made while the card was held stays ignored after the answer is taken back', () => {
    const held = hold('b', 20, 'p');
    const free: D = { id: held.id, data: released(held.data, 30)! };
    const late = swap('a', 25, 'p', 'q');
    const r = resolveDeal(slot, [base('a', 10, 'p'), free, late]);
    expect(r.cards[0]).toMatchObject({ held: false, holdTags: [], swapsLeft: 3, card: { prompt: { id: 'p' } } });
    // a new swap counts, also from the phone whose first one was ignored (same id, written over it)
    expect(ids([base('a', 10, 'p'), free, swap('a', 40, 'p', 'r')])).toEqual(['r']);
    expect(ids([base('a', 10, 'p'), free, late, swap('b', 40, 'p', 'r')])).toEqual(['r']);
    // held again: still held, and the first hold is still on record
    const again: D = { id: held.id, data: { k: 'hold', slot, index: 0, at: 50, promptId: 'p', was: (free.data as ReleasedDoc).was } };
    expect(resolveDeal(slot, [base('a', 10, 'p'), again, late]).cards[0]).toMatchObject({ held: true, card: { prompt: { id: 'p' } } });
    expect(released(again.data, 60)).toMatchObject({ was: [{ from: 20, to: 30 }, { from: 50, to: 60 }] });
    expect([released(undefined, 1), released(free.data, 1)]).toEqual([undefined, undefined]);
  });
  it('keeps the deal someone had answered when they take the answer back', () => {
    const held = hold('b', 20, 'q');
    const free: D = { id: held.id, data: released(held.data, 30)! };
    expect(ids([base('a', 10, 'p'), base('b', 12, 'q'), free])).toEqual(['q']);
    expect(ids([base('a', 10, 'p'), base('b', 12, 'q'), free, hold('a', 40, 'p')])).toEqual(['p']);
  });
  it('stops after twelve swaps', () => {
    const docs = [base('a', 0, 'p0')];
    for (let i = 0; i < 15; i++) docs.push(swap('a', i + 1, `p${i}`, `p${i + 1}`, i + 1));
    expect(ids(docs)).toEqual(['p12']);
  });
  it('resolves every index on its own', () => {
    const r = resolveDeal(slot, [base('a', 10, 'p', 'q', 'r'), swap('b', 20, 'q', 'x', 1, 1), hold('a', 15, 'p', 0)]);
    expect(r.cards.map((c) => [c.card.prompt.id, c.held, c.swapsLeft])).toEqual([['p', true, 3], ['x', false, 2], ['r', false, 3]]);
  });
  it('agrees on a pact by two tags, or by one shared confirmation', () => {
    const pact = (tag: MemberTag, both?: true): D => ({ id: pactId(slot, tag), data: { k: 'pact', slot, at: 1, ...(both ? { both } : {}) } });
    expect(resolveDeal(slot, [pact('a')]).pact.agreed).toBe(false);
    expect(resolveDeal(slot, [pact('a'), pact('b')]).pact.agreed).toBe(true);
    expect(resolveDeal(slot, [pact('b', true)]).pact.agreed).toBe(true);
  });
  it('ignores other slots, deleted and malformed documents', () => {
    const junk = [
      { id: 'x', data: null }, { id: 'y', data: { k: 'base', slot, at: 1, cards: [{}] } }, { id: 'z', data: { k: 'swap', slot, at: 1 } },
      { id: 'w', data: { ...base('b', 1, 'zz').data, slot: 'other' } },
    ];
    expect(resolveDeal(slot, [...junk, base('a', 10, 'p')]).cards.map((c) => c.card.prompt.id)).toEqual(['p']);
  });
  it('gives one answer for any order of arrival', () => {
    const docs = [
      base('a', 10, 'p', 'k'), base('b', 11, 'q', 'k'), swap('a', 20, 'p', 'r'), swap('b', 20, 'q', 's'), swap('a', 31, 'r', 't', 2),
      swap('b', 30, 'r', 'u', 2), hold('b', 40, 'u'), swap('a', 50, 'k', 'm', 1, 1), hold('a', 45, 'k', 1),
      { id: holdId(slot, 0, 'a'), data: { k: 'released', slot, index: 0, at: 29, was: [{ promptId: 'r', from: 22, to: 29 }] } } as D,
    ];
    const want = resolveDeal(slot, docs);
    for (let i = 0; i < 500; i++) expect(resolveDeal(slot, seeded(`o${i}`).shuffle(docs))).toEqual(want);
    expect(want.cards.map((c) => c.card.prompt.id)).toEqual(['u', 'k']);
  });
});

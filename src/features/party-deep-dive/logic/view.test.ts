import { describe, expect, it } from 'vitest';
import { newPlan } from './plan';
import type { Depth, Entry, Plan, Slot } from './plan';
import { aheadCount, canGoOn, offerSlotOf, tideOpen, tideResult, viewOf } from './view';
import type { ViewInput } from './view';

const slot = (cardId: string, depth: Depth = 2, more: Partial<Slot> = {}): Slot => ({ kind: 'prompt', cardId, depth, heat: 0, src: 'pack', ...more });
const e = (c: string): Entry => ({ k: 'typed', c });
const dealt = { 0: slot('c0', 1), 1: slot('c1') };
const full = { ...dealt, 2: slot('c2', 1), 3: slot('c3'), 4: slot('c4', 1, { kind: 'surfacing' }) };
const mk = (over: Partial<Plan> = {}): Plan => ({ ...newPlan('s', 5, 'deck', dealt), ...over });
const look = (over: Partial<ViewInput> = {}) => viewOf({
  plan: mk(), me: 'a', havePick: true, sealedMine: [], sealedTheirs: [], mine: {}, theirs: {}, online: true, ...over,
});
const entries = (...slots: number[]) => Object.fromEntries(slots.map((i) => [i, e(`c${i}`)]));
const seen = (...slots: number[]) => ({ a: Object.fromEntries(slots.map((i) => [i, true as const])) });

describe('viewOf', () => {
  it('asks for a pick first', () => expect(look({ havePick: false })).toEqual({ v: 'pick' }));
  it('answers the opening cards, then waits for the picks', () => {
    expect(look()).toEqual({ v: 'answer', slot: 0 });
    expect(look({ sealedMine: [0], mine: entries(0) })).toEqual({ v: 'answer', slot: 1 });
    expect(look({ sealedMine: [0, 1], mine: entries(0, 1) })).toEqual({ v: 'waiting', why: 'needs-pick' });
  });
  it('pops bubbles before showing new cards', () => {
    expect(look({ sealedMine: [0], sealedTheirs: [0, 1], mine: entries(0), theirs: entries(0) })).toEqual({ v: 'reveal', slot: 0 });
    expect(look({ plan: mk({ seen: seen(0) }), sealedMine: [0], sealedTheirs: [0, 1], mine: entries(0), theirs: entries(0) }))
      .toEqual({ v: 'answer', slot: 1 });
  });
  it('waits for the pair to open online, and carries on offline', () => {
    const x = { sealedMine: [0], sealedTheirs: [0], mine: entries(0) };
    expect(look(x)).toEqual({ v: 'reveal', slot: 0 });
    expect(look({ ...x, online: false })).toEqual({ v: 'answer', slot: 1 });
    const all = { plan: mk({ cap: 2, slots: full, seen: seen(0, 1, 2, 3) }), sealedMine: [0, 1, 2, 3, 4], sealedTheirs: [0, 1, 2, 3, 4], online: false,
      mine: entries(0, 1, 2, 3, 4), theirs: entries(0, 1, 2, 3) };
    expect(look(all)).toEqual({ v: 'waiting', why: 'opening' });
  });
  it('stops at three cards ahead', () => {
    const plan = mk({ cap: 2, slots: full });
    expect(look({ plan, sealedMine: [0, 1], mine: entries(0, 1) })).toEqual({ v: 'answer', slot: 2 });
    expect(look({ plan, sealedMine: [0, 1, 2], mine: entries(0, 1, 2) })).toEqual({ v: 'waiting', why: 'ahead' });
    expect(look({ plan: { ...plan, seen: seen(0) }, sealedMine: [0, 1, 2], sealedTheirs: [0], mine: entries(0, 1, 2), theirs: entries(0) }))
      .toEqual({ v: 'answer', slot: 3 });
  });
  it('deals when it can, says so when it cannot', () => {
    const x = { plan: mk({ cap: 2 as const }), sealedMine: [0, 1], mine: entries(0, 1) };
    expect(look(x)).toEqual({ v: 'dealing', slot: 2 });
    expect(look({ ...x, online: false })).toEqual({ v: 'waiting', why: 'offline-deal' });
  });
  it('shows an interlude until I am done with it', () => {
    const inter = (done?: Record<string, true>) => mk({ slots: { ...dealt, 1: slot('c1', 2, { inter: { cardId: 'wild-1', ...(done ? { done } : {}) } }) } });
    const x = { sealedMine: [0], mine: entries(0) };
    expect(look({ ...x, plan: inter() })).toEqual({ v: 'interlude', slot: 1 });
    expect(look({ ...x, plan: inter({ b: true }) })).toEqual({ v: 'interlude', slot: 1 });
    expect(look({ ...x, plan: inter({ a: true }) })).toEqual({ v: 'answer', slot: 1 });
  });
  it('passes a drifted card without a word to whoever never saw it', () => {
    const plan = mk({ slots: { ...dealt, 0: slot('c0', 1, { drifted: true }) } });
    expect(look({ plan })).toEqual({ v: 'effect', do: 'seal-null', slot: 0 });
    expect(look({ plan, sealedMine: [0], sealedTheirs: [0], mine: { 0: null }, theirs: entries(0) })).toEqual({ v: 'effect', do: 'mark-seen', slot: 0 });
  });
  it('leaves a note for whoever had answered it', () => {
    expect(look({ sealedMine: [0], sealedTheirs: [0], mine: entries(0), theirs: { 0: null } })).toEqual({ v: 'drifted', slot: 0 });
  });
  it('surfaces now: lets the rest go and heads for the closing card', () => {
    const plan = mk({ cap: 2, surfaceNow: true, seen: seen(0) });
    const x = { plan, sealedTheirs: [0], theirs: entries(0) };
    expect(look({ ...x, sealedMine: [0], mine: entries(0) })).toEqual({ v: 'effect', do: 'seal-null', slot: 1 });
    expect(look({ ...x, sealedMine: [0, 1, 2, 3], mine: { ...entries(0), 1: null, 2: null, 3: null } })).toEqual({ v: 'dealing', slot: 4 });
    expect(look({ plan: mk({ surfaceNow: true }), sealedMine: [0, 1, 2, 3], mine: { ...entries(0), 1: null, 2: null, 3: null } })).toEqual({ v: 'dealing', slot: 4 });
  });
  it('ends with the summary only when everything is seen', () => {
    const all = [0, 1, 2, 3, 4];
    const x = { sealedMine: all, mine: entries(...all) };
    expect(look({ ...x, plan: mk({ cap: 2, slots: full }) })).toEqual({ v: 'waiting', why: 'all-sealed' });
    const both = { ...x, sealedTheirs: all, theirs: entries(...all) };
    expect(look({ ...both, plan: mk({ cap: 2, slots: full, seen: seen(0, 1, 2, 3) }) })).toEqual({ v: 'reveal', slot: 4 });
    expect(look({ ...both, plan: mk({ cap: 2, slots: full, seen: seen(...all) }) })).toEqual({ v: 'summary' });
  });
});

describe('helpers', () => {
  it('counts how far ahead I am', () => expect(aheadCount([0, 1, 2], [0, 3])).toBe(2));
  it('knows when there is more to do', () => {
    expect(canGoOn({ v: 'answer', slot: 1 })).toBe(true);
    expect(canGoOn({ v: 'waiting', why: 'ahead' })).toBe(false);
  });
  it('keeps the offer where it was after the limit rose', () => {
    expect(offerSlotOf(mk({ cap: 2 }))).toBe(1);
    expect(offerSlotOf(mk({ cap: 3, tide: 'deeper' }))).toBe(1);
    expect(offerSlotOf(mk({ cap: 3 }))).toBe(2);
    expect(offerSlotOf(mk())).toBeNull();
  });
  it('offers only while a later card is still open', () => {
    expect(tideOpen(mk({ cap: 2 }), 1)).toBe(true);
    expect(tideOpen(mk({ cap: 2 }), 0)).toBe(false);
    expect(tideOpen(mk({ cap: 2, tide: 'stay' }), 1)).toBe(false);
    expect(tideOpen(mk({ cap: 2, surfaceNow: true }), 1)).toBe(false);
    expect(tideOpen(mk({ cap: 2, slots: full }), 1)).toBe(false);
  });
  it('has one line per outcome', () => {
    expect(tideResult(mk({ cap: 2 }))).toBeNull();
    expect(tideResult(mk({ cap: 2, tide: 'stay' }))).toBe('Staying in the Wade tonight.');
    expect(tideResult(mk({ cap: 3, tide: 'stay' }))).toBe('Staying at a Swim tonight.');
    expect(tideResult(mk({ cap: 3, tide: 'deeper' }))).toBe('Going a little deeper.');
  });
});

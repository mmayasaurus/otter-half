import { describe, expect, it } from 'vitest';
import { DATES } from '../content/dates';
import { card } from '../testing/cards';
import { DECK_CATEGORIES } from '../types';
import { dealOrder, handful, passesChips } from './deal';

const ctx = { spaceId: 'raft', me: 'a', apartMode: false };
const byId = new Map(DATES.map((c) => [c.id, c]));
const cat = (id: string): string | undefined => byId.get(id)?.cat;

describe('dealOrder', () => {
  it('is the same every time for one person, and different for the two', () => {
    const mine = dealOrder(DATES, ctx);
    expect(dealOrder([...DATES].reverse(), ctx)).toEqual(mine);
    expect(dealOrder(DATES, { ...ctx, me: 'b' })).not.toEqual(mine);
    expect(dealOrder(DATES, { ...ctx, spaceId: 'other' })).not.toEqual(mine);
    expect([...mine].sort()).toEqual(DATES.map((c) => c.id));
  });
  it('never puts two of a kind next to each other while more than one kind is left', () => {
    const uneven = DATES.filter((c, i) => c.cat !== 'talk' || i % 3 === 0);
    const order = dealOrder(uneven, ctx);
    for (let i = 1; i < order.length; i++) {
      const left = new Set(order.slice(i - 1).map(cat));
      if (left.size > 1) expect(cat(order[i])).not.toBe(cat(order[i - 1]));
    }
    expect(new Set(order.slice(0, 10).map(cat)).size).toBe(DECK_CATEGORIES.length);
  });
  it('leads with apart-friendly cards in apart mode, keeping the order otherwise', () => {
    const plain = dealOrder(DATES, ctx);
    const apart = dealOrder(DATES, { ...ctx, apartMode: true });
    const works = (id: string): boolean => byId.get(id)?.apart === true;
    expect(apart).toEqual([...plain.filter(works), ...plain.filter((id) => !works(id))]);
    expect(apart.slice(0, 12).every(works)).toBe(true);
  });
  it('leaves retired cards out', () => {
    const order = dealOrder([card('d001'), card('d002', { retired: true })], ctx);
    expect(order).toEqual(['d001']);
  });
});

describe('chips', () => {
  it('have to agree', () => {
    const c = card('d001', { place: 'out', cost: 'free', len: 'short', energy: 'medium', apart: false, access: true });
    expect(passesChips(c, [])).toBe(true);
    expect(passesChips(c, ['out', 'free', 'short', 'access'])).toBe(true);
    for (const chip of ['home', 'low', 'apart']) expect(passesChips(c, ['out', chip === 'home' ? 'home' : chip])).toBe(chip === 'home');
    expect(passesChips(c, ['home'])).toBe(false);
  });
  it('read "At home" and "Out" together as everywhere', () => {
    expect(passesChips(card('a', { place: 'out' }), ['home', 'out'])).toBe(true);
    expect(passesChips(card('a', { place: 'home' }), ['home', 'out'])).toBe(true);
  });
});

describe('handful', () => {
  const all = Array.from({ length: 30 }, (_, i) => card(`c${i}`, { place: i % 2 ? 'out' : 'home' }));
  const cardOf = (id: string) => all.find((c) => c.id === id);
  const queue = all.map((c) => c.id);
  it('is twelve cards in queue order', () => {
    expect(handful({ queue, scouted: [], chips: [], cardOf })).toEqual(queue.slice(0, 12));
    expect(handful({ queue: queue.slice(0, 5), scouted: [], chips: [], cardOf })).toHaveLength(5);
  });
  it('leads with scouted cards that are still undecided, whatever the chips say', () => {
    const got = handful({ queue, scouted: ['c21', 'gone', 'c4', 'c21'], chips: ['home'], cardOf });
    expect(got.slice(0, 2)).toEqual(['c21', 'c4']);
    expect(got).toHaveLength(12);
    expect(new Set(got).size).toBe(12);
    expect(got.slice(2).every((id) => cardOf(id)?.place === 'home')).toBe(true);
  });
  it('skips ids nobody knows', () => {
    expect(handful({ queue: ['nope', 'c1'], scouted: [], chips: [], cardOf })).toEqual(['c1']);
  });
});

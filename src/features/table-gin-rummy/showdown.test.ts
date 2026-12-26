import { describe, expect, it } from 'vitest';
import { parseCards } from '@/kits/table-cards-kit';
import { VECTORS } from './dev/positions';
import { best, resolveShowdown, totalOf } from './showdown';

const BONUS = { ginBonus: 25, undercut: 25 };
const same = (cards: number[]): number[] => [...cards].sort((a, b) => a - b);

describe('showdown', () => {
  for (const v of VECTORS) {
    it(`${v.id} comes out as written`, () => {
      const k = parseCards(v.k);
      const d = parseCards(v.d);
      const r = resolveShowdown(k, d, best(k).melds, BONUS, 1);
      expect(same(r.laid.map((l) => l.card))).toEqual(same(parseCards(v.laid)));
      expect([r.leftK, r.leftD]).toEqual(v.left);
      expect(r.how).toBe(v.how);
      expect(r.points).toBe(v.points);
      expect(r.diff + r.bonus).toBe(v.points);
      // every card is accounted for, once
      expect(same([...r.meldsD.flat(), ...r.looseD])).toEqual(same(d));
      expect(same([...r.meldsK.flat(), ...r.looseK])).toEqual(same(k));
      expect(totalOf(r.looseD) - totalOf(r.laid.map((l) => l.card))).toBe(r.leftD);
    });
  }

  it('S6 gives up a better grouping to lay two cards off', () => {
    expect(best(parseCards(VECTORS[5].d)).total).toBe(14);
  });

  it('follows the bonuses and the multiplier', () => {
    const k = parseCards(VECTORS[4].k);
    expect(resolveShowdown(k, parseCards(VECTORS[4].d), best(k).melds, { ginBonus: 20, undercut: 10 }, 2).points).toBe(82);
  });

  it('groups the diamond run, not the sevens', () => {
    expect(best(parseCards('7S 7H 7D 8D 9D KC')).total).toBe(24);
  });
});

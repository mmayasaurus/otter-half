import { describe, expect, it } from 'vitest';
import { CATALOG } from '../catalog';
import type { OwnedDoc, Row } from '../logic/docs';
import { makeRng } from '../logic/random';
import { computeStall, ownershipIndex, roundOrder, stallCutoff, stallPools, weightedOrder } from '../logic/stall';
import type { ItemDef, OwnershipIndex, Saturation, StallSlot } from '../types';

const ITEMS = Object.values(CATALOG);
const dayAt = (i: number): string => new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);
const stall = (day: string, opts: { reshuffle?: number; owned?: OwnershipIndex } = {}, items: ItemDef[] = ITEMS): StallSlot[] =>
  computeStall(items, day, 'raft-1', makeRng, opts);

describe('dailyStall', () => {
  it('sets out eight different things in the promised roles, every day', () => {
    for (let i = 0; i < 250; i++) {
      const s = stall(dayAt(i));
      expect(s.map((x) => x.role)).toEqual(['wearable', 'wearable', 'wearable', 'decor', 'decor', 'decor', 'recolour', 'again']);
      expect(s.map((x) => x.slot)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      expect(new Set(s.map((x) => x.itemId)).size).toBe(8);
      const rarity = s.map((x) => CATALOG[x.itemId]!.rarity);
      expect(rarity.slice(0, 3).filter((r) => r === 'rare').length).toBeLessThanOrEqual(1);
      expect(rarity.slice(3, 6).filter((r) => r === 'rare').length).toBeLessThanOrEqual(1);
      expect(rarity.slice(0, 6)).toContain('common');
      for (const x of s) {
        expect(x.price).toEqual(CATALOG[x.itemId]!.price);
        expect(x.price.shells).toBeGreaterThan(0);
        expect(CATALOG[x.itemId]!.duo).toBeUndefined();
      }
      expect(s[6]!.variant).toBeDefined();
    }
  });
  it('is the same on both phones, and differs by Raft and day', () => {
    expect(stall('2026-03-10')).toEqual(stall('2026-03-10'));
    expect(stall('2026-03-10')).not.toEqual(stall('2026-03-11'));
    expect(computeStall([...ITEMS].reverse(), '2026-03-10', 'raft-1', makeRng)).toEqual(stall('2026-03-10'));
    expect(computeStall(ITEMS, '2026-03-10', 'raft-2', makeRng)).not.toEqual(stall('2026-03-10'));
  });
  it('reshuffles seven and leaves the eighth', () => {
    for (let i = 0; i < 20; i++) {
      const a = stall(dayAt(i));
      const b = stall(dayAt(i), { reshuffle: 1 });
      expect(b[7]).toEqual(a[7]);
      expect(b.slice(0, 7)).not.toEqual(a.slice(0, 7));
    }
  });
  it('brings everything round once a cycle', () => {
    const all = stallPools(ITEMS).all;
    const seen = Array.from({ length: all.length }, (_, i) => stall(dayAt(i))[7]!.itemId);
    expect(new Set(seen).size).toBe(all.length);
    expect(roundOrder(stallPools(ITEMS), 'raft-1', makeRng)).toHaveLength(all.length);
  });
  it('leans towards what nobody has', () => {
    const all = stallPools(ITEMS).all;
    const owned = new Map<string, Saturation>(all.filter((_, i) => i % 2 === 0).map((d) => [d.id, 2]));
    let fresh = 0;
    for (let i = 0; i < 200; i++) fresh += stall(dayAt(i), { owned }).slice(0, 6).filter((x) => !owned.has(x.itemId)).length;
    expect(fresh / 1200).toBeGreaterThanOrEqual(0.75);
    for (let i = 0; i < 40; i++) expect(owned.has(stall(dayAt(i), { owned })[7]!.itemId)).toBe(false);
    const everything = new Map<string, Saturation>(all.map((d) => [d.id, 2]));
    expect(stall('2026-03-10', { owned: everything })).toHaveLength(8);
  });
  it('copes with small catalogs', () => {
    expect(stall('2026-03-10', {}, [])).toEqual([]);
    const five = stallPools(ITEMS).D.slice(0, 5);
    const s = stall('2026-03-10', {}, five);
    expect(new Set(s.map((x) => x.itemId)).size).toBe(s.length);
    expect(s).toHaveLength(5);
    expect(s[s.length - 1]!.role).toBe('again');
  });
});

describe('weightedOrder', () => {
  it('is steady and respects weight', () => {
    const pool = Array.from({ length: 10 }, (_, i) => ({ id: `i${i}` }));
    const order = (seed: string) => weightedOrder(pool, makeRng(seed), (e) => (e.id === 'i3' ? 50 : 1)).map((e) => e.id);
    expect(order('a')).toEqual(order('a'));
    expect([...order('a')].sort()).toEqual(pool.map((p) => p.id));
    expect(Array.from({ length: 100 }, (_, i) => order(`s${i}`)[0]).filter((id) => id === 'i3').length).toBeGreaterThan(65);
  });
});

describe('ownershipIndex', () => {
  it('counts what both phones can agree on', () => {
    const r = (id: string, itemId: string, owner: string, more: Partial<OwnedDoc> = {}): Row<OwnedDoc> => ({ id, data: { itemId, owner, acquiredAt: 10, via: 'market', ...more } });
    const ix = ownershipIndex([
      r('1', 'hat-limpet', 'a'), r('2', 'vest-cork', 'a'), r('3', 'vest-cork', 'b', { wrappedIn: 'g' }), r('4', 'decor-fog-bell', 'a', { stash: true }),
      r('5', 'decor-float-ring', 'a', { acquiredAt: 99 }), r('6', 'decor-reed-mat', 'a', { hold: { by: 'a', at: 1 } }), r('7', 'decor-reed-mat', 'a', { variant: 'moss' }),
    ], CATALOG, 2, 50);
    expect(Object.fromEntries(ix)).toEqual({ 'hat-limpet': 1, 'vest-cork': 2, 'decor-fog-bell': 2, 'decor-reed-mat#moss': 2 });
    expect(stallCutoff('1970-01-03')).toBe(2 * 86_400_000);
  });
});

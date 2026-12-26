import { beforeAll, describe, expect, it } from 'vitest';
import type { ContentIndex } from '@/kits/rpg-engine';
import { loadCore, loadIndex, manifest } from '@/kits/rpg-content';
import { cacheOf, packExtras, pricesOf, traderOf } from './adapt';
import type { TraderView } from './adapt';
import { basketsOf } from './cache';
import { BACK, boughtBy, buildStall, bundleOf, buyKey, leftOf, newSale, shortOf } from './stall';
import type { StallInput } from './stall';

let index: ContentIndex;
let prices: ReturnType<typeof pricesOf>;
const chapters = manifest.chapters.filter((c) => c.available).map((c) => c.id);
beforeAll(async () => {
  index = await loadIndex(chapters);
  prices = pricesOf((await loadCore()).tuning);
});
const lately = { uid: 'u1', at: 1, item: { baseId: '', ilvl: 3, rarity: 2 as const, plus: 2 as const, stat: { id: 'ward' as const, value: 7 } } };
const input = (over: Partial<StallInput> = {}): StallInput => ({
  runId: 'r1', expeditionId: 'x', seedKey: 's|run:r1', level: 5, chapterIndex: 1, trader: null, index, prices, held: {}, lately: [undefined, undefined],
  spare: { greetings: 7, shells: ['a teapot', 'a jug'] }, now: 1, ...over,
});
const baseId = () => (index.all('item') as { id: string }[])[0]!.id;

describe('buildStall', () => {
  it('puts four to six known goods on the table for every trader in the packs', () => {
    const ids = (index.all('trader') as { id: string }[]).map((t) => t.id);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const trader = traderOf(index, id)!;
      const s = buildStall(input({ trader }));
      expect(s.goods.length, id).toBeGreaterThanOrEqual(4);
      expect(s.goods.length, id).toBeLessThanOrEqual(6);
      expect(new Set(s.goods.map((g) => g.id)).size).toBe(s.goods.length);
      for (const g of s.goods) {
        expect(g.shells).toBeGreaterThanOrEqual(1);
        expect(g.k === 'item' ? index.has('item', g.seed.baseId) : index.has('material', g.materialId)).toBe(true);
      }
      expect(s.shell).toBe(trader.shell);
      expect(s.greetingId).toBeLessThan(trader.greetings.length);
      // the same on both phones
      expect(buildStall(input({ trader }))).toEqual(s);
    }
  });
  it('reads the older spellings the same way', () => {
    const id = baseId();
    const now = { trader: { shell: 'a jug', greetings: ['Hi.'], stock: [{ baseId: id, price: 'large', limit: 1 }, { materialId: 'spare-line', n: 3, price: 'small', limit: 2 }] } };
    const old = { trader: { shell: 'a jug', lines: ['Hi.'], goods: [{ itemId: id, priceTier: 3 }, { matId: 'spare-line' }] } };
    const fake = (t: unknown): ContentIndex => ({ ...index, get: () => t }) as ContentIndex;
    expect(traderOf(fake(old.trader), 't')).toEqual({ ...traderOf(fake(now.trader), 't'), rows: [
      { what: { k: 'item', baseId: id }, tier: 2, limit: 1 }, { what: { k: 'mat', materialId: 'spare-line', n: 3 }, limit: 2 }] });
    expect(traderOf(fake({ stock: [{ shortOf: true }] }), 't')!.rows).toEqual([{ what: { k: 'short' }, limit: 2 }]);
    expect(traderOf(index, 'nobody')).toBeNull();
  });
  it('stands on its own when a pack brings nothing', () => {
    const s = buildStall(input());
    expect(s.goods).toHaveLength(4);
    expect(s.goods.every((g) => g.k === 'mat')).toBe(true);
    expect(['a teapot', 'a jug']).toContain(s.shell);
  });
  it('takes its prices from the content', () => {
    const trader: TraderView = { shell: 'x', greetings: ['x'], rows: [
      { what: { k: 'item', baseId: baseId() }, tier: 2, limit: 1 }, { what: { k: 'mat', materialId: 'tumbled-glass', n: 3 }, limit: 2 },
      { what: { k: 'mat', materialId: 'sturdy-patch', n: 1 }, limit: 1 }, { what: { k: 'item', baseId: baseId() }, limit: 1 }] };
    expect(buildStall(input({ trader })).goods.map((g) => g.shells)).toEqual([50, 15, 10, 25]);
    expect(buildStall(input({ trader, traderPct: 10 })).goods.map((g) => g.shells)).toEqual([55, 17, 11, 28]);
    expect(buildStall(input({ trader, traderPct: -100 })).goods.map((g) => g.shells)).toEqual([1, 1, 1, 1]);
    expect(pricesOf(undefined).items).toEqual([12, 25, 50]);
    expect(pricesOf({ trader: { itemShells: [1, 'x'], materialShells: { 'spare-line': 9 } } })).toMatchObject({ items: [1, 25, 50], mats: { 'spare-line': 9, 'ember-salt': 20 } });
  });
  it('brings back what was broken down, as it was made and never dropped by the cap', () => {
    const rows = Array.from({ length: 7 }, () => ({ what: { k: 'item' as const, baseId: baseId() }, limit: 1 }));
    const s = buildStall(input({ trader: { shell: 'x', greetings: [], rows }, lately: [undefined, { ...lately, item: { ...lately.item, baseId: baseId() } }] }));
    expect(s.goods).toHaveLength(6);
    expect(s.goods.at(-1)).toMatchObject({ id: BACK, tag: 'brought-back', limit: 1, shells: 50, seed: { plus: 0, stat: { value: 7 } } });
    expect(buildStall(input({ lately: [{ ...lately, item: { ...lately.item, baseId: 'from-the-future' } }, undefined] })).goods.some((g) => g.id === BACK)).toBe(false);
  });
  it('offers what the party is short of, ember salt only from chapter 5', () => {
    const none = new Set<string>();
    expect(shortOf({}, 1, none)).toBe('spare-line');
    expect(shortOf({ 'spare-line': 5, 'tumbled-glass': 2, 'weathered-plank': 2 }, 1, none)).toBe('tumbled-glass');
    const all = { 'spare-line': 5, 'tumbled-glass': 5, 'weathered-plank': 5 };
    expect(shortOf(all, 4, none)).toBe('spare-line');
    expect(shortOf(all, 5, none)).toBe('ember-salt');
    expect(shortOf({}, 1, new Set(['spare-line']))).toBe('tumbled-glass');
  });
});

describe('sales', () => {
  const s = () => ({ ...buildStall(input()), sold: { s0: { 1: 'a', 2: 'b' }, s1: { 1: 'b' } } });
  it('counts copies and names them once', () => {
    const stall = s();
    expect(leftOf(stall, stall.goods[0]!)).toBe(0);
    expect(leftOf(stall, stall.goods[1]!)).toBe(1);
    expect(boughtBy(stall)).toBe(3);
    expect(buyKey('r1', 's1', 2)).toBe('stall.r1.s1.2');
    expect(newSale({ sold: { s0: { 1: 'a' } } }, stall, 'a')).toEqual({ slot: 's0', by: 'b' });
    expect(newSale(stall, stall, 'a')).toBeNull();
    expect(bundleOf(stall.goods[0]!)).toEqual({ mats: { 'spare-line': 4 } });
  });
});

describe('the cache', () => {
  it('fills two different baskets, the same on both phones', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const [one, two] = basketsOf(`seed-${i}`, 5);
      expect(one.materialId).not.toBe(two.materialId);
      expect(basketsOf(`seed-${i}`, 5)).toEqual([one, two]);
      seen.add(one.materialId).add(two.materialId);
      for (const b of basketsOf(`seed-${i}`, 4)) expect(b.materialId).not.toBe('ember-salt');
    }
    expect(seen.size).toBe(4);
  });
  it('finds its loot table: by name, by cache, by region, or the common one', () => {
    for (const { id } of index.all('cache') as { id: string }[]) {
      const c = cacheOf(index, id, undefined);
      expect(index.has('lootTable', c.tableId)).toBe(true);
      expect(c.finds.length).toBeGreaterThan(0);
    }
    expect(cacheOf(index, 'loot-cache', undefined)).toEqual({ tableId: 'loot-cache', finds: [] });
    expect(cacheOf(index, 'nothing', undefined).tableId).toBe('loot-cache');
    expect(index.has('lootTable', 'loot-cache')).toBe(true);
  });
});

describe('packExtras', () => {
  it('knows the tie-up of every chapter in the build, wherever the pack keeps it', () => {
    for (const id of chapters) {
      const x = packExtras(index, id)!;
      if (x.tieupSceneId) expect(index.has('scene', x.tieupSceneId), id).toBe(true);
      expect(x.regionName).not.toBe('');
    }
    expect(packExtras(index, 'ch99')).toBeNull();
    expect(packExtras(null, 'ch0')).toBeNull();
    const old = { ...index, get: (kind: string, id: string) => (kind === 'chapter' ? { ...index.chapter('ch1'), tieupSceneId: undefined, beats: { tieup: 'old-place' } } : index.get(kind as 'region', id)) } as ContentIndex;
    expect(packExtras(old, 'ch1')!.tieupSceneId).toBe('old-place');
  });
});

import { describe, expect, it } from 'vitest';
import { buildIndex, rollLoot } from '@/kits/rpg-engine';
import type { Drop } from '@/kits/rpg-engine';
import core from './core';
import { gateParty } from './testing';

const index = buildIndex(core, []);
const SEEDS = 2000;
const LEVEL = 8;
const heroes = gateParty(index, LEVEL, 'breakwater', 'weatherhand').heroes.map((h) => h.build);

/** What one hero brings home from the tables, on average over the seeds, each roll without pity. */
function average(tables: readonly string[]) {
  const sum = { items: 0, rares: 0, mats: {} as Record<string, number> };
  for (let i = 0; i < SEEDS; i++) tables.forEach((id, n) => {
    const { drops } = rollLoot({ tableId: `loot-${id}`, level: LEVEL, heroes, pity: {}, seed: `sim-${i}`, key: `n${n}` }, index);
    for (const d of (drops[heroes[0]!.memberId] ?? []) as Drop[]) {
      if (d.k === 'item') {
        sum.items++;
        if (d.item.rarity === 2) sum.rares++;
      } else if (d.k === 'material') sum.mats[d.id] = (sum.mats[d.id] ?? 0) + d.n;
    }
  });
  const per = (n: number | undefined) => (n ?? 0) / SEEDS;
  return { items: per(sum.items), rares: per(sum.rares), mat: (id: string) => per(sum.mats[id]) };
}
const untangle = ['untangle', 'ravels-low', 'squalls-low'];
const expedition = [...untangle, ...untangle, ...untangle, 'untangle', 'ravels-low', 'ravels-low', 'knotty', 'ravels-high', 'cache'];

describe('loot over 2,000 seeded rolls', () => {
  it('gives an item about every fourth untangling', () => {
    const { items } = average(['untangle']);
    expect(items).toBeGreaterThan(0.21);
    expect(items).toBeLessThan(0.29);
  });
  it('gives 2 to 3 items an expedition, a Rare about once a chapter', () => {
    const one = average(expedition);
    expect(one.items).toBeGreaterThan(2);
    expect(one.items).toBeLessThan(3);
    expect(one.rares * 4).toBeGreaterThan(0.6);
    expect(one.rares * 4).toBeLessThan(2);
  });
  it('pays for most of a +3 with one expedition, and keeps ember salt scarce', () => {
    const one = average(expedition);
    const need = { 'spare-line': 14, 'tumbled-glass': 4, 'weathered-plank': 1 };
    // Two heroes earn alike and may share; half of a Common +3 each is the least an expedition brings.
    for (const [id, n] of Object.entries(need)) expect(one.mat(id) * 2, id).toBeGreaterThan(n * 0.8);
    const chapter = one.mat('ember-salt') * 4 + average(['snarl']).mat('ember-salt');
    expect(chapter).toBeGreaterThan(1);
    expect(chapter).toBeLessThan(3);
  });
  it('gives every family what it turns into, most of the time', () => {
    for (const f of core.families) {
      const drop = core.keeps.find((k) => k.id === f.keepId)!.dropId;
      expect(average([`${f.id}-low`]).mat(drop), f.id).toBeGreaterThan(0.45);
    }
  });
  it('keeps supplies and items out of the Odd Job parcel', () => {
    const table = core.lootTables.find((t) => t.id === 'loot-odd-job')!;
    const supplies = new Set(core.materials.filter((m) => m.class === 'supply').map((m) => m.id));
    for (const { drop } of table.entries) expect(drop.k === 'material' && !supplies.has(drop.id)).toBe(true);
  });
  it('adds up to 100 in every errand table', () => {
    for (const h of [2, 4, 8]) expect(core.lootTables.find((t) => t.id === `loot-errand-${h}h`)!.entries.reduce((n, e) => n + e.weight, 0)).toBe(100);
  });
});

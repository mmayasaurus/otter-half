import { describe, expect, it, vi } from 'vitest';
import {
  battleLoot, breakdownYield, buildIndex, itemStatPct, mergeBundles, mintItem, resolveTimed, rollItem, rollLoot, timedProgress, upgradeCost,
  type Drop, type ItemInstance, type ItemSeed,
} from './index';
import { fixtures } from './fixtures';
import { at, encounterOf, fight, freeze, index, tweak } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const heroes = freeze(fixtures.party.heroes.map((h) => h.build));
const roll = (tableId: string, n: number, o: { level?: number; pity?: Record<string, number>; who?: typeof heroes } = {}) =>
  rollLoot({ tableId, level: o.level ?? 10, heroes: o.who ?? heroes, pity: o.pity ?? {}, seed: 'loot', key: 'k' + n }, index);
const items = (drops: Drop[]): ItemSeed[] => drops.flatMap((d) => (d.k === 'item' ? [d.item] : []));

describe('rolling', () => {
  it('does not care in which order the heroes are passed', () => {
    for (let n = 0; n < 300; n++) {
      const flipped = roll('fx-loot-mixed', n, { who: heroes.slice().reverse() });
      expect(flipped).toEqual(roll('fx-loot-mixed', n));
    }
  });

  it('never lets ten items in a row stay under Rare, and lands near the printed shares', () => {
    let pity: Record<string, number> = {};
    const count = [0, 0, 0, 0];
    let since = 0;
    for (let n = 0; n < 20_000; n++) {
      const out = roll('fx-loot-node', n, { pity, who: [heroes[0]!] });
      pity = out.pity;
      const got = items(out.drops['m-a']!)[0]!;
      count[got.rarity]!++;
      since = got.rarity >= 2 ? 0 : since + 1;
      expect(since).toBeLessThan(10);
      expect(pity['rare.m-a']).toBe(since);
    }
    const pct = count.map((x) => Math.round(x / 200));
    expect(Math.abs(pct[0]! - 58)).toBeLessThanOrEqual(1);
    expect(Math.abs(pct[1]! - 27)).toBeLessThanOrEqual(1);
    expect(Math.abs(pct[2]! - 15)).toBeLessThanOrEqual(1);
    expect(pct[3]).toBe(0);
  });

  it('Twins always arrive as a pair', () => {
    for (let n = 0; n < 200; n++) {
      const { drops } = roll('fx-loot-twin', n);
      for (const own of Object.keys(drops)) {
        const other = own === 'm-a' ? 'm-b' : 'm-a';
        for (const item of items(drops[own]!)) {
          const twin = items(drops[other]!).find((x) => x.twinKey === item.twinKey)!;
          expect([item.baseId, twin.baseId].sort()).toEqual(['fx-left-glove', 'fx-right-glove']);
          expect(item.rarity).toBeGreaterThanOrEqual(1);
          expect(twin.rarity).toBe(item.rarity);
        }
      }
      expect(items(roll('fx-loot-twin', n, { who: [heroes[0]!] }).drops['m-a']!)).toHaveLength(2);
    }
  });

  it('leans to the Calling, respects item level and never drops a keep by chance', () => {
    const seen: Record<string, number> = {};
    for (let n = 0; n < 3000; n++) for (const i of items(roll('fx-loot-node', n, { level: 5 }).drops['m-a']!)) seen[i.baseId] = (seen[i.baseId] ?? 0) + 1;
    expect(seen['fx-oar']).toBeGreaterThan(seen['fx-reel']! * 2);
    for (const id of ['fx-shell', 'fx-scarf', 'fx-left-glove']) expect(seen[id]).toBeUndefined();
  });

  it('rolls one named item with its stat line and trait', () => {
    expect(rollItem('fx-coat', 0, 1, 's', 'k', index).stat).toEqual({ id: 'poise', value: 2 });
    const rare = rollItem('fx-button', 2, 14, 's', 'k', index);
    expect(rare.stat.value).toBe(6);
    expect(rare.traitId).toBeDefined();
    expect(rollItem('fx-coat', 0, 14, 's', 'k', index).traitId).toBeUndefined();
    const minted = mintItem(rare, { uid: 'i-1', ownerId: 'm-a', foundBy: 'm-b', foundAt: 5 });
    expect(minted).toMatchObject({ v: 1, uid: 'i-1', ownerId: 'm-a', foundBy: 'm-b', plus: 0 });
    expect('twinKey' in minted).toBe(false);
  });
});

const item = (rarity: ItemInstance['rarity'], plus: ItemInstance['plus'], ilvl: number, baseId = 'fx-coat'): ItemInstance => ({
  ...mintItem(rollItem(baseId, rarity, ilvl, 's', 'k', index), { uid: 'i', ownerId: 'm-a', foundBy: 'm-a', foundAt: 0 }), plus,
});

describe('gear numbers', () => {
  it('prints the stat examples', () => {
    expect([item(0, 0, 1), item(1, 2, 10), item(2, 3, 14), item(3, 5, 30)].map((i) => itemStatPct(i))).toEqual([2, 6, 9, 15]);
  });
  it('costs and returns what the tables say', () => {
    expect(upgradeCost(item(0, 0, 1), index)).toEqual({ mats: { 'spare-line': 3 }, workbench: 1, twoKey: false });
    expect(upgradeCost(item(2, 2, 1), index)).toEqual({ mats: { 'spare-line': 12, 'tumbled-glass': 6, 'weathered-plank': 2 }, workbench: 2, twoKey: false });
    expect(upgradeCost(item(1, 3, 1), index)).toEqual({ mats: { 'weathered-plank': 2, 'ember-salt': 1 }, workbench: 3, twoKey: true });
    expect(upgradeCost(item(1, 5, 1), index)).toBeNull();
    expect(breakdownYield(item(2, 3, 1), index)).toEqual({ 'spare-line': 18, 'tumbled-glass': 6, 'weathered-plank': 2 });
    expect(breakdownYield(item(0, 0, 1), index)).toEqual({ 'spare-line': 2 });
    expect(breakdownYield(item(3, 0, 1), index)).toEqual({});
    expect(breakdownYield(item(1, 0, 1, 'fx-shell'), index)).toEqual({});
  });
  it('merges bundles', () => {
    const a = freeze({ xp: 5, mats: { x: 1 }, flags: { f: 2 }, codex: [{ kind: 'k', id: '1' }] });
    const b = freeze({ xp: 7, mats: { x: 2, y: 1 }, flags: { f: 1, g: 1 }, codex: [{ kind: 'k', id: '1' }, { kind: 'k', id: '2' }], loot: [{ tableId: 't', level: 1 }] });
    expect(mergeBundles(a, b)).toEqual({ xp: 12, mats: { x: 3, y: 1 }, flags: { f: 2, g: 1 }, codex: [{ kind: 'k', id: '1' }, { kind: 'k', id: '2' }], loot: [{ tableId: 't', level: 1 }] });
    expect(mergeBundles({}, {})).toEqual({});
  });
});

it('lists what a fight leaves: settled ones, then the encounter; wandered ones leave nothing', () => {
  const s = tweak(fight(['fx-grudge', 'fx-sock', 'fx-thread'], { foeLevel: 8 }), (x) => {
    at(x, 'f0').settled = true;
    at(x, 'f1').away = true;
    at(x, 'f2').settled = true;
    x.outcome = 'settled';
  });
  const def = { ...encounterOf([], 8), lootTableId: 'fx-loot-mixed' };
  expect(battleLoot(def, s, index)).toEqual([
    { tableId: 'fx-loot-scraps', level: 9 }, { tableId: 'fx-loot-scraps', level: 9 }, { tableId: 'fx-loot-mixed', level: 9 },
  ]);
});

describe('timers', () => {
  const t = freeze({ kind: 'errand', startedAt: 1000, durationMs: 100, seedKey: 's', payload: { errandId: 'er-fx', bonusRolls: 1, level: 3 } });
  it('is done when it is done, and patient with odd clocks', () => {
    expect(timedProgress(t, 1050)).toEqual({ pct: 50, msLeft: 50 });
    expect(timedProgress(t, 0)).toEqual({ pct: 0, msLeft: 100 });
    expect(timedProgress(t, 9e9)).toEqual({ pct: 100, msLeft: 0 });
    expect(resolveTimed(t, 1099, index)).toEqual({ done: false });
    expect(resolveTimed({ ...t, kind: 'plot' }, 1100, index)).toEqual({ done: true });
    const now = resolveTimed(t, 1100, index);
    expect(now).toEqual(resolveTimed(t, 9e9, index));
    expect(now.rewards!.mats!['spare-line']).toBeGreaterThan(0);
    const more = resolveTimed({ ...t, sendOff: true }, 1100, index);
    expect(more.rewards!.mats!['spare-line']).toBeGreaterThanOrEqual(now.rewards!.mats!['spare-line']!);
  });
});

describe('the index', () => {
  const { core, chapter } = fixtures;
  it('finds things, or says what is missing', () => {
    expect(index.skill('fx-douse').name).toBe('Douse');
    expect(index.has('status', 'guarded')).toBe(true);
    expect(index.get('skill', 'nope')).toBeUndefined();
    expect(() => index.skill('nope')).toThrow('no skill "nope"');
    expect(index.spliceHalf('rigger', 'open').nameFragment).toBe('Jury-Rig');
    expect(index.line('say-second')).toBeTypeOf('string');
    expect(index.all('looseEnd')).toHaveLength(12);
    expect(index.all('nothing')).toEqual([]);
  });
  it('lists every duplicate at once, built-in statuses included', () => {
    const again = { ...core, skills: [...core.skills, core.skills[0]!, core.skills[1]!], statuses: [...core.statuses, { ...core.statuses[0]!, id: 'guarded' }] };
    expect(() => buildIndex(again, [chapter])).toThrow('duplicate ids: status "guarded", skill "fx-douse", skill "fx-lean-in"'.slice(0, 13));
    try {
      buildIndex(again, [chapter]);
    } catch (e) {
      for (const id of ['guarded', 'fx-douse', 'fx-lean-in']) expect((e as Error).message).toContain(id);
    }
  });
});

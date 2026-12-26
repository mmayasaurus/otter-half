import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildIndex, deriveStats, fixtures, hash32, itemStatPct } from '@/kits/rpg-engine';
import type { ContentIndex, ItemBaseDef, ItemInstance, Rarity, Slot } from '@/kits/rpg-engine';
import { loadCore } from '@/kits/rpg-content';
import { COLLECTIONS } from '@/kits/rpg-save';
import { createFakeServer, heroBuild, itemSeed, seedCampaign, settle } from '@/kits/rpg-save/testing';
import type { FakeServer, TestKit } from '@/kits/rpg-save/testing';
import { listCounts, mendStep, SLOTS, slotOf, storeRows, twinOfItem, viewItem, viewMaterial, workbenchRecipes, yieldOf } from './adapt';
import { badgeOf, canBreak, covers, isNew, kindOf, look, ownerLine, sameHaul, spares, staleMarks, tidyCard, tray, wornUids } from './bag';
import type { Marks, Worn } from './bag';
import { statsOf, wearing, whatIf } from './compare';
import { affordable, craftSeed, isKnown, recipeRows, shortBy } from './craft';
import { expired, finishDelivery, giveMaterials, openOf, readDelivery, SENT_KEPT_MS } from './delivery';
import type { DeliveryDeps, DeliveryDoc } from './delivery';

let c: ContentIndex;
// the real core pack, and the engine's tiny chapter because a campaign needs one to be in
beforeAll(async () => { c = buildIndex(await loadCore(), [fixtures.chapter]); });

let n = 0;
/** One thing in m-a's bag, found by m-a, unless told otherwise. */
function thing(baseId: string, more: Partial<ItemInstance> = {}): ItemInstance {
  const base = c.get<ItemBaseDef>('item', baseId);
  n += 1;
  return {
    v: 1, uid: `u${String(n).padStart(4, '0')}`, baseId, ilvl: 1, rarity: 1, plus: 0, stat: { id: base?.stat ?? 'poise', value: 4 },
    ownerId: 'm-a', foundBy: 'm-a', foundAt: n, ...more,
  };
}
const NONE: Marks = {};
const nobody = new Set<string>();

describe('adapt, against the real core pack', () => {
  it('knows every item, and wraps what it does not know', () => {
    for (const base of c.all('item') as ItemBaseDef[]) {
      const v = viewItem(thing(base.id), c);
      expect([v.known, v.name, v.slot, v.art]).toEqual([true, base.name, base.slot, base.art]);
    }
    const odd = thing('it-from-next-year', { traitId: 'tr-unheard-of', stat: { id: 'ward', value: 7 } });
    expect(viewItem(odd, c)).toMatchObject({ known: false, name: 'Something from further along', slot: undefined, stat: 7 });
    expect([yieldOf(odd, c), mendStep(odd, c), canBreak(odd, nobody, c), twinOfItem(odd.baseId, c)]).toEqual([{}, null, false, undefined]);
  });
  it('finds the other half of a Twin from either side', () => {
    const [a, b] = [twinOfItem('it-needle', c)!, twinOfItem('it-thread', c)!];
    expect([a.otherId, b.otherId, a.id]).toEqual(['it-thread', 'it-needle', b.id]);
    expect(a.line).toBe(b.line);
  });
  it('prices a step: Fine as listed, Rare double, Storied triple, nothing after +3', () => {
    const at = (rarity: Rarity, plus: ItemInstance['plus']) => mendStep(thing('it-lucky-bailer', { rarity, plus }), c);
    expect(at(1, 0)).toEqual({ mats: { 'spare-line': 3 }, workbench: 1, to: 1 });
    expect(at(0, 1)).toEqual({ mats: { 'spare-line': 5, 'tumbled-glass': 1 }, workbench: 1, to: 2 });
    expect(at(1, 2)).toEqual({ mats: { 'spare-line': 6, 'tumbled-glass': 3, 'weathered-plank': 1 }, workbench: 2, to: 3 });
    expect(at(2, 1)!.mats).toEqual({ 'spare-line': 10, 'tumbled-glass': 2 });
    expect(at(3, 2)!.mats).toEqual({ 'spare-line': 18, 'tumbled-glass': 9, 'weathered-plank': 3 });
    expect([at(1, 3), at(1, 4), at(1, 5)]).toEqual([null, null, null]);
  });
  it('yields the vectors, and one more line at Workbench 5', () => {
    const fine2 = thing('it-lucky-bailer', { rarity: 1, plus: 2 });
    expect(yieldOf(fine2, c)).toEqual({ 'spare-line': 7, 'tumbled-glass': 1 });
    expect(yieldOf(fine2, c, 5)).toEqual({ 'spare-line': 8, 'tumbled-glass': 1 });
    expect(yieldOf(thing('it-lucky-bailer', { rarity: 2, plus: 3 }), c)).toEqual({ 'spare-line': 18, 'tumbled-glass': 6, 'weathered-plank': 2 });
    expect(yieldOf(thing('it-lucky-bailer', { rarity: 0 }), c, 4)).toEqual({ 'spare-line': 2 });
    expect([yieldOf(thing('it-needle'), c, 5), yieldOf(thing('it-lucky-bailer', { rarity: 3 }), c, 5)]).toEqual([{}, {}]);
  });
  it('lists the stores: four materials always, the rest when somebody has some', () => {
    const rows = storeRows(c, { 'kelp-frond': 2, 'sturdy-patch': 0, 'moon-dust': 1 }, { 'true-word': 1 });
    expect(rows.material.map((m) => m.id)).toEqual(['spare-line', 'tumbled-glass', 'weathered-plank', 'ember-salt']);
    expect(rows.ingredient.map((m) => [m.id, m.name])).toEqual([['kelp-frond', 'Kelp Frond'], ['moon-dust', 'Moon Dust']]);
    expect(rows.supply.map((m) => m.id)).toEqual(['true-word']);
    expect(viewMaterial('true-word', c).buff).toMatch(/check/);
    expect(listCounts({ 'tumbled-glass': 2, 'spare-line': 9, 'ember-salt': 0 }, c)).toBe('9 spare line, 2 tumbled glass');
  });
  it('offers only what one pair of paws can make at the Workbench', () => {
    const all = workbenchRecipes(c);
    expect(all.length).toBeGreaterThanOrEqual(8);
    for (const r of all) expect([r.rarity, Object.keys(r.cost).length > 0]).toEqual([1, true]);
    expect(all.some((r) => r.id === 'rc-oar-for-two' || r.id.startsWith('rc-plus'))).toBe(false);
  });
});

describe('the tray', () => {
  const bundle = (id: string, more: Partial<DeliveryDoc> = {}): DeliveryDoc =>
    ({ v: 1, id, from: 'm-b', to: 'm-a', materialId: 'spare-line', n: 4, state: 'sent', at: 5, ...more });
  it('tells gifts, finds and my own things apart', () => {
    expect(kindOf(thing('it-cup', { giftedBy: 'm-b' }), 'm-a')).toBe('gift');
    expect(kindOf(thing('it-cup', { foundBy: 'm-b' }), 'm-a')).toBe('found');
    expect(kindOf(thing('it-cup', { giftedBy: 'm-a' }), 'm-a')).toBe('plain');
  });
  it('puts gifts first, then bundles, then finds, newest first', () => {
    const old = thing('it-cup', { uid: 'g1', giftedBy: 'm-b', foundAt: 99 });
    const gift = thing('it-cup', { uid: 'g2', giftedBy: 'm-b', foundAt: 1 });
    const f1 = thing('it-cup', { uid: 'f1', foundBy: 'm-b', foundAt: 10 });
    const f2 = thing('it-cup', { uid: 'f2', foundBy: 'm-b', foundAt: 20 });
    const opened = thing('it-cup', { uid: 'f3', foundBy: 'm-b' });
    const worn = thing('it-cup', { uid: 'f4', foundBy: 'm-b' });
    const plain = thing('it-cup');
    const theirs = thing('it-cup', { uid: 'x', ownerId: 'm-b', foundBy: 'm-c' });
    const got = tray({
      items: [f1, plain, old, opened, worn, f2, gift, theirs], seen: { f3: 1 }, worn: new Set(['f4']), me: 'm-a',
      deliveries: [bundle('d1'), bundle('d2', { at: 9 }), bundle('d3', { state: 'open' }), bundle('d4', { to: 'm-b', from: 'm-a' })],
    });
    expect(got.map((e) => e.key)).toEqual(['g2', 'g1', 'd2', 'd1', 'f2', 'f1']);
  });
  it('forgets marks of what left, but never from an empty list', () => {
    const kept = thing('it-cup', { uid: 'here' });
    expect(staleMarks({ here: 1, gone: 1 }, [kept])).toEqual(['gone']);
    expect(staleMarks({ here: 1, gone: 1 }, [])).toEqual([]);
  });
  it('shows one badge: worn, new, gift, kept', () => {
    const i = thing('it-cup', { giftedBy: 'm-b' });
    const o = { worn: nobody, seen: { [i.uid]: 1 } as Marks, pins: { [i.uid]: 1 } as Marks, mine: true };
    expect(badgeOf(i, { ...o, worn: new Set([i.uid]) })).toBe('worn');
    expect(badgeOf(i, { ...o, seen: NONE })).toBe('new');
    expect(badgeOf(i, o)).toBe('gift');
    expect(badgeOf({ ...i, giftedBy: undefined } as ItemInstance, o)).toBe('kept');
    // the other bag never hints at what is unopened or pinned
    expect(badgeOf({ ...i, giftedBy: undefined } as ItemInstance, { ...o, mine: false, seen: NONE })).toBeUndefined();
  });
});

describe('looking through the bag', () => {
  it('sorts and filters, and leaves the unknown out of every slot', () => {
    const a = thing('it-lucky-bailer', { stat: { id: 'power', value: 3 }, plus: 2, ilvl: 1, foundAt: 1 });
    const b = thing('it-lucky-bailer', { stat: { id: 'power', value: 5 }, ilvl: 9, foundAt: 2, rarity: 2, traitId: 'tr-patient' });
    const d = thing('it-cup', { stat: { id: 'ward', value: 4 }, ilvl: 5, foundAt: 3, giftedBy: 'm-b' });
    const odd = thing('it-unheard-of', { foundAt: 4 });
    const all = [a, b, d, odd];
    const uids = (o: Partial<Parameters<typeof look>[1]>) => look(all, { sort: 'new', filters: [], pins: { [a.uid]: 1 }, c, ...o }).map((i) => i.uid);
    expect(uids({})).toEqual([odd, d, b, a].map((i) => i.uid));
    expect(uids({ sort: 'strength' }).slice(0, 2)).toEqual([b.uid, a.uid]);
    expect(uids({ sort: 'level' })[0]).toBe(b.uid);
    expect(uids({ slot: 'tool' })).toEqual([b.uid, a.uid]);
    expect([uids({ filters: ['trait'] }), uids({ filters: ['twin'] }), uids({ filters: ['gift'] }), uids({ filters: ['kept'] })])
      .toEqual([[b.uid], [d.uid], [d.uid], [a.uid]]);
    expect(uids({ filters: ['trait', 'gift'] })).toEqual([]);
  });
  it('says where a thing came from, first match first', () => {
    const name = (id: string): string => ({ 'm-a': 'you', 'm-b': 'Mo' })[id] ?? 'somebody';
    expect(ownerLine(thing('it-cup', { craftedBy: ['m-b', 'm-a'], giftedBy: 'm-b' }), name)).toBe('Made by Mo and you');
    expect(ownerLine(thing('it-cup', { craftedBy: ['m-b'], giftedBy: 'm-b' }), name)).toBe('A gift from Mo');
    expect(ownerLine(thing('it-cup', { craftedBy: ['m-a'] }), name)).toBe('Made by you');
    expect(ownerLine(thing('it-cup', { foundBy: 'm-b' }), name)).toBe('Picked up by Mo');
    expect(ownerLine(thing('it-cup'), name)).toBe('Found by you');
  });
  it('finds what the other bag got at the same time, two at most', () => {
    const mine = thing('it-cup', { foundAt: 7 });
    const theirs = ['x1', 'x2', 'x3'].map((uid) => thing('it-cup', { uid, ownerId: 'm-b', foundAt: 7 }));
    const other = thing('it-cup', { ownerId: 'm-b', foundAt: 8 });
    expect(sameHaul(mine, [...theirs, other]).map((i) => i.uid)).toEqual(['x3', 'x2']);
  });
});

/** A small repeatable stream of numbers for the property tests. */
const stream = (seed: string) => { let i = 0; return (max: number): number => hash32(`${seed}/${i++}`) % max; };
function randomBag(seed: string) {
  const roll = stream(seed);
  const bases = (c.all('item') as ItemBaseDef[]).map((b) => b.id);
  const few = bases.slice(0, 6); // few bases, so that things really do cover each other
  const items = Array.from({ length: 1 + roll(80) }, (_, i) => {
    const baseId = roll(3) ? few[roll(few.length)]! : bases[roll(bases.length)]!;
    const base = c.item(baseId);
    return thing(baseId, {
      uid: `r${hash32(`${seed}${i}`).toString(36)}${i}`, rarity: roll(4) as Rarity, plus: (roll(4) ? 0 : roll(4)) as ItemInstance['plus'],
      stat: { id: base.stat, value: 3 + roll(4) }, ...(roll(3) ? {} : { traitId: base.traits[roll(base.traits.length)] }),
      ...(roll(8) ? {} : { giftedBy: 'm-b' }), ...(roll(8) ? {} : { craftedBy: ['m-a'] }),
    });
  });
  const some = (one: number): Marks => Object.fromEntries(items.filter(() => roll(10) < one).map((i) => [i.uid, 1 as const]));
  const worn: Worn = {};
  for (const slot of SLOTS) { const first = items.find((i) => slotOf(i, c) === slot); if (first && roll(2)) worn[slot] = first; }
  return { items, seen: some(8), pins: some(1), worn: wornUids(worn) };
}

describe('spares', () => {
  it('covering is a strict order: never itself, never both ways, and it passes on', () => {
    for (let round = 0; round < 12; round++) {
      const items = randomBag(`order${round}`).items.slice(0, 24);
      for (const x of items) {
        expect(covers(x, x, c)).toBe(false);
        for (const y of items) {
          if (!covers(x, y, c)) continue;
          expect(covers(y, x, c)).toBe(false);
          for (const z of items) if (covers(y, z, c)) expect(covers(x, z, c)).toBe(true);
        }
      }
    }
  });
  it('never suggests anything somebody could want back', () => {
    let suggested = 0;
    for (let round = 0; round < 150; round++) {
      const bag = randomBag(`bag${round}`);
      const out = spares(bag.items, { ...bag, c });
      suggested += out.length;
      const gone = new Set(out.map((i) => i.uid));
      for (const a of out) {
        expect(bag.worn.has(a.uid) || isNew(a, bag.seen, bag.worn) || Boolean(bag.pins[a.uid])).toBe(false);
        expect([a.giftedBy, a.craftedBy, a.plus, a.rarity <= 1]).toEqual([undefined, undefined, 0, true]);
        expect(canBreak(a, bag.worn, c)).toBe(true);
        // after a clean sweep something that does the same job is still in the bag
        expect(bag.items.some((b) => !gone.has(b.uid) && covers(b, a, c))).toBe(true);
      }
    }
    expect(suggested).toBeGreaterThan(100);
  });
  it('leaves everyone their first Memento', () => {
    const [x, y] = [thing('it-good-pebble', { rarity: 0 }), thing('it-good-pebble', { rarity: 0, stat: { id: c.item('it-good-pebble').stat, value: 9 } })];
    expect(covers(y, x, c)).toBe(true);
    expect(spares([x, y], { worn: nobody, seen: { [x.uid]: 1, [y.uid]: 1 }, pins: NONE, c })).toEqual([]);
  });
  it('nudges from 45, and always from 60', () => {
    expect([tidyCard(44, 9), tidyCard(45, 0), tidyCard(45, 3), tidyCard(59, 1), tidyCard(60, 0), tidyCard(80, 5)])
      .toEqual([null, null, { k: 'spares', n: 3 }, { k: 'spares', n: 1 }, { k: 'full' }, { k: 'full' }]);
  });
});

describe('compare', () => {
  const hero = () => ({ ...heroBuild('Pebble', 'breakwater', c, 9), memberId: 'm-a', equip: {} });
  const ask = (worn: Worn, slot: Slot, candidate: ItemInstance | null, level = 20) =>
    whatIf({ hero: hero(), level, knacks: [], worn, partnerWorn: {}, c, slot, candidate });
  it('gives the difference in the very numbers of deriveStats', () => {
    const now = thing('it-spare-button', { stat: { id: 'ward', value: 5 } });
    const next = thing('it-nice-stone', { stat: { id: 'poise', value: 12 } });
    const [b, a] = [deriveStats(hero(), 20, [now], [], c), deriveStats(hero(), 20, [next], [], c)];
    expect(ask({ charm: now }, 'charm', next)).toEqual([
      { k: 'stat', stat: 'poise', before: b.maxPoise, after: a.maxPoise, by: a.maxPoise - b.maxPoise },
      { k: 'stat', stat: 'ward', before: b.ward, after: a.ward, by: a.ward - b.ward },
    ]);
    expect(a.maxPoise).toBeGreaterThan(b.maxPoise);
  });
  it('knows an empty slot, a take-off, a small one and an even one', () => {
    const stone = thing('it-nice-stone', { stat: { id: 'poise', value: 12 } });
    const [on] = ask({}, 'charm', stone);
    const [off] = ask({ charm: stone }, 'charm', null);
    expect([on, off]).toMatchObject([{ k: 'stat', stat: 'poise' }, { k: 'stat', stat: 'poise' }]);
    if (on?.k === 'stat' && off?.k === 'stat') expect(off.by).toBe(-on.by);
    const button = thing('it-spare-button', { stat: { id: 'ward', value: 3 } });
    expect(ask({}, 'charm', button, 9)).toEqual([{ k: 'small' }]);
    expect(ask({ charm: button }, 'charm', { ...button, uid: 'twin-of-it' }, 9)).toEqual([{ k: 'even' }]);
    expect(ask({}, 'charm', null)).toEqual([{ k: 'even' }]);
  });
  it('counts what the other one wears', () => {
    const mine = thing('it-spare-button', { giftedBy: 'm-b' });
    const theirs = thing('it-nice-stone', { ownerId: 'm-b', giftedBy: 'm-a' });
    const o = { hero: hero(), level: 20, knacks: [], worn: { charm: mine }, partnerWorn: { charm: theirs }, c };
    expect(statsOf(o).cherished).toBe(true);
    expect(whatIf({ ...o, slot: 'charm', candidate: null }).some((l) => l.k === 'stat' && l.stat === 'poise' && l.by < 0)).toBe(true);
    expect(wearing(o.worn, 'charm', null)).toEqual({});
  });
});

describe('making things', () => {
  it('makes the same thing for the same key', () => {
    const r = workbenchRecipes(c).find((x) => x.id === 'rc-working-whistle')!;
    const o = { level: 7, seed: 'sea', me: 'm-a', c };
    const one = craftSeed(r, { ...o, key: 'k1' });
    expect(craftSeed(r, { ...o, key: 'k1' })).toEqual(one);
    expect(one).toMatchObject({ baseId: r.baseId, rarity: 1, ilvl: 7, plus: 0, craftedBy: ['m-a'] });
    const traited = Array.from({ length: 300 }, (_, i) => craftSeed(r, { ...o, key: `t${i}` })).filter((s) => s.traitId).length;
    expect(traited).toBeGreaterThan(300 * 0.25);
    expect(traited).toBeLessThan(300 * 0.45);
  });
  it('knows what is short, what is written down, and the order of the list', () => {
    expect(shortBy({ a: 3, b: 1 }, { a: 1, b: 1 })).toEqual({ a: 2 });
    expect([affordable({ a: 1 }, {}), affordable({ a: 1 }, { a: 1 })]).toEqual([false, true]);
    expect([isKnown({}, {}), isKnown({ flag: 'f' }, {}), isKnown({ flag: 'f' }, { f: 1 })]).toEqual([true, false, true]);
    const all = workbenchRecipes(c);
    const hidden = { ...all[0]!, id: 'rc-hidden', flag: 'not-yet' };
    const rows = recipeRows([hidden, ...all], { flags: {}, workbench: 1, stock: { 'spare-line': 99, 'tumbled-glass': 99, 'spare-part': 1 } });
    expect(rows[0]).toMatchObject({ ready: true, recipe: { id: 'rc-working-whistle' } });
    expect(rows.at(-1)).toMatchObject({ known: false, recipe: { id: 'rc-hidden' } });
    expect(rows.find((r) => r.recipe.stationLevel === 2)?.ready).toBe(false);
  });
});

describe('against the real save', () => {
  let s: FakeServer;
  let a: TestKit;
  let b: TestKit;
  beforeEach(() => {
    s = createFakeServer();
    ({ a, b } = seedCampaign(s, { content: c, level: 6 }));
  });
  const stock = (kit: TestKit) => ({ ...kit.read.materials(kit.read.me()!) });
  const fill = (kit: TestKit, mats: Record<string, number>, key = 'fill') => kit.rpg.grant({ mats }, key, { to: kit.read.me()! });
  async function own(kit: TestKit, baseId: string, more: { rarity?: Rarity; plus?: ItemInstance['plus'] } = {}): Promise<ItemInstance> {
    const r = await kit.rpg.grant({ items: [itemSeed(baseId, more, c)] }, `own.${baseId}.${n++}`, { to: kit.read.me()! });
    return kit.read.item(r.items[kit.read.me()!]![0]!)!;
  }
  const less = (was: Record<string, number>, now: Record<string, number>) =>
    Object.fromEntries([...new Set([...Object.keys(was), ...Object.keys(now)])].map((id) => [id, (now[id] ?? 0) - (was[id] ?? 0)]).filter(([, d]) => d !== 0));

  it('the price and the yield on screen are what the kit really moves', async () => {
    await fill(a, { 'spare-line': 60, 'tumbled-glass': 20, 'weathered-plank': 5 });
    s.put(COLLECTIONS.stations, 'workbench', { v: 1, stationId: 'workbench', level: 2, progress: {}, builtBy: [], updatedAt: 1 });
    for (const rarity of [0, 1, 2] as const) {
      let item = await own(a, 'it-lucky-bailer', { rarity });
      for (;;) {
        const step = mendStep(item, c);
        if (!step) break;
        const was = stock(a);
        expect(await a.rpg.upgrade(item.uid)).toBe(true);
        expect(less(was, stock(a))).toEqual(Object.fromEntries(Object.entries(step.mats).map(([id, x]) => [id, -x])));
        item = a.read.item(item.uid)!;
        expect(item.plus).toBe(step.to);
      }
      expect(item.plus).toBe(3);
      const was = stock(a);
      await a.rpg.breakDown(item.uid);
      expect(less(was, stock(a))).toEqual(yieldOf(item, c));
      await fill(a, { 'spare-line': 40, 'tumbled-glass': 20, 'weathered-plank': 5 }, `more${rarity}`);
    }
  });

  it('what a comparison promises is what the party view shows after wearing it', async () => {
    const item = await own(a, 'it-nice-stone', { rarity: 2 });
    const party = a.read.party();
    const lines = whatIf({ hero: party.me!, level: party.level, knacks: [], worn: a.read.equipped('m-a'), partnerWorn: a.read.equipped('m-b'), c, slot: 'charm', candidate: item });
    await a.rpg.equip('charm', item.uid);
    const now = a.read.party().stats('m-a')!;
    const key = { poise: 'maxPoise', power: 'power', ward: 'ward' } as const;
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) if (l.k === 'stat') expect(now[key[l.stat]]).toBe(l.after);
  });

  it('a craft pays once, and a second try with the same key gives the same thing', async () => {
    const r = workbenchRecipes(c).find((x) => x.id === 'rc-working-whistle')!;
    await fill(a, { ...r.cost, 'spare-line': 10 });
    const make = () => a.rpg.exchange({
      key: 'one-key', cost: r.cost, to: 'me', bundle: { items: [craftSeed(r, { level: 6, seed: a.read.campaign()!.seed, key: 'one-key', me: 'm-a', c })] },
    });
    const one = await make();
    const left = stock(a);
    const two = await make();
    expect(two!.items['m-a']).toEqual(one!.items['m-a']);
    expect([two!.duplicate, stock(a)]).toEqual([true, left]);
    expect(a.read.item(one!.items['m-a']![0]!)).toMatchObject({ rarity: 1, ilvl: 6, craftedBy: ['m-a'], ownerId: 'm-a' });
    expect(await a.rpg.exchange({ key: 'other', cost: { 'ember-salt': 1 }, bundle: {}, to: 'me' })).toBeNull();
  });

  describe('a delivery', () => {
    const COLL = 'rpg-gear.deliveries';
    const doc = (id = 'd1', amount = 4): DeliveryDoc => ({ v: 1, id, from: 'm-a', to: 'm-b', materialId: 'spare-line', n: amount, state: 'open', at: 1 });
    const journal = () => s.docs(COLL).map((d) => readDelivery(d.data)).filter((d) => d !== null);
    /** The real saga over the real kit; `breakAfter` drops the answer of one step, as a lost signal would. */
    function deps(breakAfter = 0): DeliveryDeps & { told: number } {
      let step = 0;
      const lost = async <T>(work: Promise<T>): Promise<T> => {
        const out = await work;
        step += 1;
        if (step === breakAfter) throw new Error('the signal dropped');
        return out;
      };
      const o = {
        told: 0,
        put: (d: DeliveryDoc) => lost(Promise.resolve(s.put(COLL, d.id, d))),
        spend: (cost: Record<string, number>, key: string) => lost(a.rpg.spendMaterials(cost, key)),
        grant: (bundle: Parameters<DeliveryDeps['grant']>[0], key: string, to: { to: string }) => lost(a.rpg.grant(bundle, key, to)),
        markSent: (id: string) => lost(Promise.resolve(s.put(COLL, id, { ...journal().find((d) => d.id === id)!, state: 'sent' }))),
        drop: async (id: string) => { s.put(COLL, id, undefined); },
        tell: () => { o.told += 1; return Promise.resolve(); },
      };
      return o;
    }
    const both = () => [a.read.stock('m-a', 'spare-line'), a.read.stock('m-b', 'spare-line')];

    it.each([0, 1, 2, 3, 4])('lands exactly once when the answer after step %i is lost', async (step) => {
      await fill(a, { 'spare-line': 9 });
      if (step === 0) expect(await giveMaterials(doc(), deps())).toBe('sent');
      else {
        await expect(giveMaterials(doc(), deps(step))).rejects.toThrow('signal');
        for (const open of openOf(journal(), 'm-a')) expect(await finishDelivery(open, deps())).toBe('sent');
      }
      await settle();
      expect(both()).toEqual([5, 4]);
      expect(b.read.stock('m-b', 'spare-line')).toBe(4);
      expect(journal()).toEqual([{ ...doc(), state: 'sent' }]);
    });
    it('moves nothing when there is not enough', async () => {
      await fill(a, { 'spare-line': 3 });
      expect(await giveMaterials(doc(), deps())).toBe('short');
      expect([both(), journal()]).toEqual([[3, 0], []]);
    });
    it('a notice that cannot be sent does not spoil it', async () => {
      await fill(a, { 'spare-line': 9 });
      expect(await giveMaterials(doc(), { ...deps(), tell: () => Promise.reject(new Error('no')) })).toBe('sent');
    });
    it('leaves half-written and newer journals alone, and sweeps only its own old ones', () => {
      expect(readDelivery(doc())).toEqual(doc());
      expect([null, {}, { state: 'sent' }, { ...doc(), v: 2 }, { ...doc(), n: 0 }, { ...doc(), state: 'lost' }].map(readDelivery)).toEqual(Array(6).fill(null));
      const sent = { ...doc(), state: 'sent' as const };
      expect(expired([sent, { ...sent, from: 'm-b' }, doc()], 'm-a', SENT_KEPT_MS + 2)).toEqual([sent]);
      expect(expired([sent], 'm-a', SENT_KEPT_MS)).toEqual([]);
    });
  });

  it('+3 waits for Workbench 2, and nothing is taken for asking', async () => {
    await fill(a, { 'spare-line': 60, 'tumbled-glass': 20, 'weathered-plank': 5 });
    const item = await own(a, 'it-lucky-bailer', { plus: 2 });
    expect(mendStep(item, c)).toMatchObject({ to: 3, workbench: 2 });
    const was = stock(a);
    await a.rpg.upgrade(item.uid).catch(() => false);
    expect([a.read.item(item.uid)!.plus, stock(a)]).toEqual([2, was]);
  });

  it('a gift passed back is a parcel again, with the new note and the new giver', async () => {
    const { uid } = await own(a, 'it-good-pebble');
    await a.rpg.gift(uid, 'For you');
    await settle();
    expect(kindOf(b.read.item(uid)!, 'm-b')).toBe('gift');
    expect(a.read.items({ ownerId: 'm-a' })).toEqual([]);
    await b.rpg.gift(uid, 'And back');
    await settle();
    const back = a.read.item(uid)!;
    expect(back).toMatchObject({ ownerId: 'm-a', giftedBy: 'm-b', note: 'And back' });
    // giving it away forgot the mark, so it waits in the tray like any other gift
    expect(tray({ items: [back], deliveries: [], seen: {}, worn: new Set(), me: 'm-a' }).map((e) => e.k)).toEqual(['gift']);
  });

  it('a Twin wakes for a half each, and not for both halves on one Tender', async () => {
    const needle = await own(a, 'it-needle');
    const other = twinOfItem('it-needle', c)!;
    const [mine, theirs] = [await own(a, other.otherId), await own(b, other.otherId)];
    const slot = slotOf(needle, c)!;
    const party = () => a.read.party().stats('m-a')!.twinActive ?? [];
    await a.rpg.equip(slot, needle.uid);
    await a.rpg.equip(slotOf(mine, c)!, mine.uid).catch(() => undefined);
    expect(party()).toEqual([]);
    await a.rpg.equip(slot, needle.uid);
    await b.rpg.equip(slotOf(theirs, c)!, theirs.uid);
    await settle();
    expect(party()).toEqual([other.id]);
  });

  it('a full bag still takes loot, a gift and a craft', async () => {
    for (let i = 0; i < 65; i += 1) await own(a, 'it-sensible-vest');
    await a.rpg.exchange({ key: 'full', cost: {}, to: 'me', bundle: { items: [itemSeed('it-good-pebble', {}, c)] } });
    const gift = await own(b, 'it-lucky-bailer');
    await b.rpg.gift(gift.uid);
    await settle();
    expect(a.read.items({ ownerId: 'm-a' }).length).toBe(67);
  });

  it('strength is the shown value', async () => {
    const item = await own(a, 'it-lucky-bailer', { plus: 2 });
    expect(viewItem(item, c).stat).toBe(itemStatPct(item));
  });
});

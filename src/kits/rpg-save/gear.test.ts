import { beforeEach, describe, expect, it } from 'vitest';
import { rollKey, rollLoot } from '@/kits/rpg-engine';
import type { ItemInstance, ItemSeed, Slot } from '@/kits/rpg-engine';
import { COLLECTIONS } from './constants';
import { RpgError } from './errors';
import { createFakeServer, itemSeed, seedCampaign, settle } from './testing';
import type { FakeServer, TestKit } from './testing';
import type { Campaign, HeroDoc, ReceiptDoc, StationDoc, TimerDoc, YarnDoc } from './types';

let s: FakeServer;
let a: TestKit;
let b: TestKit;
beforeEach(() => {
  s = createFakeServer();
  ({ a, b } = seedCampaign(s));
});

const docs = <T>(key: keyof typeof COLLECTIONS): { id: string; rev: number; data: T }[] => s.docs(COLLECTIONS[key]) as never;
const revs = (): string => JSON.stringify(Object.values(COLLECTIONS).map((c) => s.docs(c).map((d) => [d.id, d.rev])));
const reason = (p: Promise<unknown>): Promise<string> => p.then(() => 'resolved', (e: unknown) => (e instanceof RpgError ? e.reason : String(e)));
const HOUR = 60 * 60 * 1000;

function item(uid: string, ownerId = 'm-a', more: Partial<ItemInstance> = {}): ItemInstance {
  const it: ItemInstance = { ...itemSeed('fx-left-glove'), v: 1, uid, ownerId, foundBy: 'm-a', foundAt: 1, ...more };
  s.put(COLLECTIONS.items, uid, it);
  return it;
}
const stock = (id: string, n: number, who = 'm-a'): void => s.put(COLLECTIONS.mats, `${who}.${id}`, { v: 1, memberId: who, materialId: id, n });
const slotOf = (uid: string): Slot => a.read.content()!.item(docs<ItemInstance>('items').find((i) => i.id === uid)!.data.baseId).slot;

describe('grants and prices', () => {
  it('answers a repeated key with the first receipt', async () => {
    const one = await a.rpg.grant({ mats: { 'spare-line': 2 }, xp: 5 }, 'gift-1');
    const two = await b.rpg.grant({ mats: { 'spare-line': 2 }, xp: 5 }, 'gift-1');
    expect(two).toEqual({ ...one, duplicate: true });
    expect(a.read.stock('m-a', 'spare-line')).toBe(2);
    expect(a.read.campaign()!.partyXp).toBe(5);
    const mine = await a.rpg.grant({ mats: { 'spare-line': 1 } }, 'mine', { to: 'm-a', yarn: { by: 'm-a', kind: 'errand', chapterId: 'ch-fx', data: { title: 'x' } } });
    expect(Object.keys(mine.mats)).toEqual(['m-a']);
    expect(docs<YarnDoc>('yarn').find((y) => y.id === mine.yarnId)?.data.kind).toBe('errand');
  });

  it('refuses a bundle that is too big, before anything is written', async () => {
    const before = revs();
    const flags = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`f${i}`, 1]));
    expect(await reason(a.rpg.grant({ flags }, 'big'))).toBe('invalid');
    expect(await reason(a.rpg.grant({}, 'a key with spaces'))).toBe('invalid');
    expect(revs()).toBe(before);
  });

  it('carries "nothing rare lately" from one table to the next, and keeps it on the campaign', async () => {
    const camp = (): Campaign => docs<Campaign>('campaign')[0]!.data;
    const loot = Array.from({ length: 3 }, () => ({ tableId: 'fx-loot-node', level: 9 }));
    for (let i = 0; i < 8; i++) {
      const was = camp();
      let { pity } = was;
      let drops = 0;
      loot.forEach((t, at) => {
        const rolled = rollLoot({
          ...t, heroes: ['m-a', 'm-b'].map((id) => a.read.hero(id)!), pity, seed: was.seed, key: rollKey('grant', `grant.loot-${i}`, at, 'party', 'loot'),
        }, a.read.content()!);
        ({ pity } = rolled);
        drops += Object.values(rolled.drops).flat().filter((d) => d.k === 'item').length;
      });
      const r = await a.rpg.grant({ loot }, `loot-${i}`);
      expect(camp().pity).toEqual(pity);
      expect(Object.values(r.items).flat()).toHaveLength(drops);
    }
    expect(Object.keys(camp().pity)).toEqual(expect.arrayContaining(['rare.m-a', 'rare.m-b']));
  });

  it('deals the halves of a Twin one each and links them', async () => {
    const half = (baseId: string): ItemSeed => itemSeed(baseId, { rarity: 1, twinKey: 'k1' });
    await a.rpg.grant({ items: [half('fx-left-glove'), half('fx-right-glove')] }, 'twin');
    const [x, y] = docs<ItemInstance>('items').map((i) => i.data);
    expect(new Set([x!.ownerId, y!.ownerId])).toEqual(new Set(['m-a', 'm-b']));
    expect(x!.twinOf).toBe(y!.uid);
    expect(y!.twinOf).toBe(x!.uid);
    expect(docs('items')).toHaveLength(2);
  });

  it('spends and exchanges only what is there, once per key', async () => {
    stock('spare-line', 3);
    const before = revs();
    expect(await a.rpg.spendMaterials({ 'spare-line': 4 }, 's1')).toBe(false);
    expect(await a.rpg.exchange({ key: 'e1', cost: { 'spare-line': 4 }, bundle: { mats: { 'tumbled-glass': 1 } } })).toBeNull();
    expect(revs()).toBe(before);
    expect(await a.rpg.spendMaterials({ 'spare-line': 1 }, 's1')).toBe(true);
    expect(await a.rpg.spendMaterials({ 'spare-line': 1 }, 's1')).toBe(true);
    const r = await a.rpg.exchange({ key: 'e1', cost: { 'spare-line': 2 }, bundle: { mats: { 'tumbled-glass': 1 } } });
    expect(await a.rpg.exchange({ key: 'e1', cost: { 'spare-line': 2 }, bundle: { mats: { 'tumbled-glass': 1 } } })).toEqual({ ...r, duplicate: true });
    expect(a.read.materials()).toEqual({ 'tumbled-glass': 1 });
    expect(a.read.receipts({ kinds: ['exchange'] })).toMatchObject([{ key: 'x.e1', made: 'other', by: 'm-a' }]);
  });

  it('buys with Shells: short leaves no trace, offline can be asked again, a repeat is free', async () => {
    a.port.purse = 10;
    const i = { key: 'tea', shells: 30, bundle: { mats: { 'spare-line': 1 } }, moduleId: 'rpg-expedition', itemRef: 'tea' };
    expect(await a.rpg.buy(i)).toBe('short');
    await settle();
    expect(docs('receipts')).toHaveLength(0);
    a.port.purse = 50;
    a.client.setOnline(false);
    expect(await a.rpg.buy(i)).toBe('offline');
    a.client.setOnline(true);
    expect(await a.rpg.buy(i)).toMatchObject({ duplicate: false });
    expect(await a.rpg.buy(i)).toMatchObject({ duplicate: true });
    expect(a.port.purse).toBe(20);
    expect(a.read.stock('m-a', 'spare-line')).toBe(1);
  });

  it('settles a purchase that was paid but never delivered', async () => {
    s.put(COLLECTIONS.receipts, 'buy.k', { v: 1, key: 'buy.k', kind: 'buy', at: 1, by: 'm-a', state: 'paid' });
    expect(await a.rpg.buy({ key: 'k', shells: 30, bundle: { mats: { 'spare-line': 1 } }, moduleId: 'rpg-gear', itemRef: 'x' })).toMatchObject({ duplicate: false });
    expect(a.port.purse).toBe(1000);
  });
});

describe('one item', () => {
  it('is worn, given away in one go, and only once', async () => {
    item('i1');
    const slot = slotOf('i1');
    await a.rpg.equip(slot, 'i1');
    expect(a.read.equipped('m-a')[slot]?.uid).toBe('i1');
    expect(await reason(a.rpg.breakDown('i1'))).toBe('stale');
    await a.rpg.gift('i1', '  for cold paws ');
    await settle();
    expect(docs<ItemInstance>('items')[0]!.data).toMatchObject({ ownerId: 'm-b', giftedBy: 'm-a', note: 'for cold paws' });
    expect(docs<HeroDoc>('heroes')[0]!.data.equip).toEqual({});
    expect(a.port.of('notice')).toHaveLength(1);
    const before = revs();
    await a.rpg.gift('i1');
    expect(revs()).toBe(before);
    expect(await reason(a.rpg.equip(slot, 'i1'))).toBe('not-yours');
    expect(docs<YarnDoc>('yarn').filter((y) => y.data.kind === 'gift.given')).toHaveLength(1);
  });

  it('goes only where it fits', async () => {
    item('i1');
    const wrong = (['tool', 'garb', 'charm', 'memento'] as const).find((x) => x !== slotOf('i1'))!;
    expect(await reason(a.rpg.equip(wrong, 'i1'))).toBe('invalid');
    expect(await reason(a.rpg.equip(wrong, 'nope'))).toBe('not-found');
  });

  it('becomes materials once', async () => {
    item('i1', 'm-a', itemSeed('fx-coat'));
    const [x, y] = await Promise.all([a.rpg.breakDown('i1'), a.rpg.breakDown('i1')]);
    expect(x).toEqual(y);
    expect(Object.keys(x.mats!).length).toBeGreaterThan(0);
    expect(docs('items')).toHaveLength(0);
    expect(a.read.materials()).toEqual(x.mats);
    expect(docs<ReceiptDoc>('receipts')[0]!.data.item).toMatchObject({ baseId: 'fx-coat' });
    expect(a.read.receipts({ kinds: ['break'] })).toMatchObject([{ key: 'break.i1', by: 'm-a', item: { baseId: 'fx-coat' } }]);
  });

  it('stays when it cannot become materials: a Storied find is never lost for nothing', async () => {
    const [uid] = (await a.rpg.grant({ items: [itemSeed('fx-coat', { rarity: 3 })] }, 'storied', { to: 'm-a' })).items['m-a']!;
    const before = revs();
    expect(await reason(a.rpg.breakDown(uid!))).toBe('invalid');
    expect(revs()).toBe(before);
    expect(a.read.item(uid!)?.ownerId).toBe('m-a');
  });

  it('climbs to +3 at the Workbench, one key at a time', async () => {
    item('i1');
    expect(await a.rpg.upgrade('i1')).toBe(false);
    for (const id of ['spare-line', 'tumbled-glass', 'weathered-plank', 'ember-salt']) stock(id, 50);
    expect(await a.rpg.upgrade('i1')).toBe(true);
    expect(await a.rpg.upgrade('i1')).toBe(true);
    expect(await reason(a.rpg.upgrade('i1'))).toBe('not-available');
    s.put(COLLECTIONS.stations, 'workbench', { v: 1, stationId: 'workbench', level: 2, progress: {}, builtAt: [1] });
    expect(await a.rpg.upgrade('i1')).toBe(true);
    expect(await reason(a.rpg.upgrade('i1'))).toBe('invalid');
    expect(docs<ItemInstance>('items')[0]!.data.plus).toBe(3);
  });
});

describe('two-key crafts', () => {
  const craft = (): Promise<string> => a.rpg.pledge({
    key: 'c1', kind: 'rc-x', myCost: { 'spare-line': 2 }, partnerCost: { 'spare-line': 1 },
    bundle: { items: [itemSeed('fx-shell', { rarity: 1 })] },
  });

  it('wait for the second half, then belong to the one who started', async () => {
    expect(await reason(craft())).toBe('short');
    stock('spare-line', 2);
    const id = await craft();
    expect(await craft()).toBe(id);
    expect(a.read.stock('m-a', 'spare-line')).toBe(0);
    await settle();
    expect(a.port.of('notice')).toHaveLength(1);
    expect(await reason(a.rpg.addHalf(id))).toBe('not-yours');
    expect(await b.rpg.addHalf(id)).toBeNull();
    stock('spare-line', 1, 'm-b');
    const r = await b.rpg.addHalf(id);
    expect(r).toMatchObject({ took: ['m-a', 'm-b'] });
    expect(await b.rpg.addHalf(id)).toMatchObject({ duplicate: true });
    expect(docs<ItemInstance>('items').map((i) => i.data)).toMatchObject([{ ownerId: 'm-a', craftedBy: ['m-a', 'm-b'] }]);
    expect(docs<YarnDoc>('yarn').filter((y) => y.data.kind === 'twokey.made')).toHaveLength(1);
    await settle();
    expect(b.port.of('pairHalf')).toHaveLength(1);
    await a.sync.run();
    expect(a.port.of('pairHalf')).toHaveLength(1);
    expect(await reason(a.rpg.cancelPledge(id))).toBe('stale');
  });

  it('can be called off by the starter alone, for the full price back', async () => {
    stock('spare-line', 2);
    const id = await craft();
    expect(await reason(b.rpg.cancelPledge(id))).toBe('not-yours');
    await a.rpg.cancelPledge(id);
    await a.rpg.cancelPledge(id);
    expect(a.read.stock('m-a', 'spare-line')).toBe(2);
    expect(docs('timers')).toHaveLength(0);
  });

  it('raise an item to +4', async () => {
    item('i1', 'm-a', { plus: 3 });
    const id = await a.rpg.pledge({ key: 'u', kind: 'up-4', myCost: {}, partnerCost: {}, bundle: {}, payload: { what: 'upgrade', uid: 'i1', toPlus: 4 } });
    expect(await reason(a.rpg.gift('i1'))).toBe('stale');
    await b.rpg.addHalf(id);
    expect(docs<ItemInstance>('items')[0]!.data).toMatchObject({ plus: 4, craftedBy: ['m-a', 'm-b'] });
  });
});

describe('timers', () => {
  const errand = (id?: string): Promise<string> => a.rpg.startTimer({
    ...(id ? { id } : {}), kind: 'errand', durationMs: 2 * HOUR, seedKey: 'errand|1', payload: { errandId: 'er-fx', level: 1 },
  });

  it('are claimed once, by whoever comes first, and both get the same', async () => {
    const id = await errand('e1');
    expect(await errand('e1')).toBe(id);
    expect(await b.rpg.claimTimer(id)).toBeNull();
    expect(await reason(a.rpg.sendOff(id))).toBe('not-yours');
    await b.rpg.sendOff(id);
    await b.rpg.sendOff(id);
    s.clock.advance(2 * HOUR);
    const [x, y] = await Promise.all([a.rpg.claimTimer(id), b.rpg.claimTimer(id)]);
    expect(x).toEqual(y);
    expect(docs<TimerDoc>('timers')[0]!.data).toMatchObject({ status: 'claimed', claimed: { receiptKey: `timer.${id}` } });
    expect(docs<ReceiptDoc>('receipts').filter((r) => r.id === `timer.${id}`)).toHaveLength(1);
    expect(a.read.stock('m-a', 'spare-line')).toBe(x!.mats?.['spare-line'] ?? 0);
    expect(await reason(a.rpg.startTimer({ kind: 'two-key', durationMs: 0, seedKey: 'x', payload: {} }))).toBe('invalid');
  });
});

describe('stations', () => {
  it('add up from both phones and level once, keeping what is left over', async () => {
    stock('spare-line', 5); stock('spare-line', 5, 'm-b');
    expect(await a.rpg.contribute('galley', { shells: 7, mats: { 'spare-line': 1 } }, 'p1')).toEqual({});
    const r = await b.rpg.contribute('galley', { shells: 5, mats: { 'spare-line': 1 } }, 'p2');
    expect(r).toEqual({ leveledTo: 2 });
    expect(await b.rpg.contribute('galley', { shells: 5, mats: { 'spare-line': 1 } }, 'p2')).toEqual({});
    await settle();
    expect(docs<StationDoc>('stations')[0]!.data).toMatchObject({ level: 2, progress: { shells: 2 } });
    expect(a.read.plaques('galley').map((p) => p.by)).toEqual(['m-a', 'm-b']);
    expect(b.port.purse).toBe(995);
    expect(b.port.of('feed')).toHaveLength(1);
    expect(await a.rpg.contribute('galley', {}, 'p3')).toEqual({});
    expect(docs('plaques')).toHaveLength(2);
    a.port.purse = 0;
    expect(await reason(a.rpg.contribute('galley', { shells: 5 }, 'p4'))).toBe('short');
    expect(await reason(a.rpg.contribute('attic' as never, {}, 'p5'))).toBe('invalid');
  });
});

describe('quests, flags, codex and the Yarn', () => {
  it('count from both phones, also from one that was offline', async () => {
    a.client.setOnline(false);
    await a.rpg.bumpFlag('ch-fx', 'shells-found', 2);
    await b.rpg.bumpFlag('ch-fx', 'shells-found');
    expect(await a.rpg.discover('fish', 'pip')).toEqual({ first: true });
    expect(await b.rpg.discover('fish', 'pip')).toEqual({ first: true });
    await a.rpg.say({ by: 'm-a', kind: 'fish.first', chapterId: 'ch-fx', data: { fish: 'pip' } });
    a.client.setOnline(true);
    await settle();
    expect(b.read.flags('ch-fx')).toEqual({ 'shells-found': 3 });
    expect(b.read.codex('fish').pip!.count).toBe(2);
    expect(b.read.yarn({ limit: 1 })[0]!.kind).toBe('fish.first');
    await a.rpg.setFlag('ch-fx', 'met');
    expect(a.read.flags('ch-fx').met).toBe(1);
    expect(await reason(a.rpg.setFlag('ch-fx', 'Not A Flag'))).toBe('invalid');
  });

  it('keep the first one who did a step', async () => {
    await a.rpg.questStep('q1', 'one');
    await settle();
    await b.rpg.questStep('q1', 'one');
    await b.rpg.questStep('q1', 'two', { by: 'both', done: true });
    await settle();
    expect(a.read.quest('q1')).toMatchObject({ state: 'done', steps: { one: { by: 'm-a' }, two: { by: 'both' } } });
    const run = await a.rpg.openRun({ kind: 'untangle', defId: 'x', origin: { questId: 'q2' }, returnTo: '/', key: 'q2' });
    expect(await b.rpg.openRun({ kind: 'untangle', defId: 'x', origin: { questId: 'q2' }, returnTo: '/' })).toBe(run);
    expect(a.read.quest('q2')).toMatchObject({ runId: run, state: 'active' });
  });
});

// Two phones on the fake server: every effect once, whoever notices it, and nothing lost when a phone closes half way.
import { ConflictError, OfflineError } from '@/core/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentIndex, NodeKind } from '@/kits/rpg-engine';
import { COLLECTIONS, sealCtx } from '@/kits/rpg-save';
import type { ExpeditionDoc, RunDoc } from '@/kits/rpg-save';
import { createFakeServer, itemSeed, seedCampaign, settle, testContent } from '@/kits/rpg-save/testing';
import type { FakeServer, TestKit } from '@/kits/rpg-save/testing';
import {
  bringHome, buyGood, claim, expeditionIn, finishTrader, leanTo, liftLid, marksIn, openFollowUp, openStop, packPockets, pinWaymark, readWaymark,
  regroupedRun, rememberKit, resumePacking, returnSupply, setUpStall, settleTrip, stepUp, sweep, takeBasket, tripIn, readySupply,
} from './data';
import type { Db, Deps } from './data';
import { basketsOf } from './logic/cache';
import { pending } from './logic/flow';
import type { Picks } from './logic/flow';
import { buildStall } from './logic/stall';
import { COLL } from './logic/types';
import type { StallDoc } from './logic/types';

const c: ContentIndex = testContent();
const DAY = 86_400_000;
const EXP = 'x-ch-fx-0';
const NO_PICKS: Picks = { theirsByFray: false, bothLocked: false };
let s: FakeServer;
let a: TestKit;
let b: TestKit;
let A: Deps;
let B: Deps;

/** `db.update` as the app's own data layer does it, over the fake one. */
function dbOf(kit: TestKit): Db {
  const { db } = kit.client;
  return {
    get: (coll, id) => db.get(coll, id), list: (coll) => db.list(coll), isLoading: (coll) => db.isLoading(coll),
    set: (coll, id, data, opts) => db.set(coll, id, data, opts), merge: (coll, id, patch) => db.merge(coll, id, patch), del: (coll, id) => db.del(coll, id),
    async update(coll, id, fn) {
      for (let i = 0; i < 5; i++) {
        const cur = db.get(coll, id);
        const next = fn(cur?.data as never);
        if (next === undefined) return cur;
        try { return await db.set(coll, id, next, { ifRev: cur?.rev ?? 0 }); } catch (err) { if (!(err instanceof ConflictError)) throw err; }
        await settle();
      }
      throw new ConflictError('busy');
    },
  } as Db;
}
const depsOf = (kit: TestKit, me: string, partner: string | null): Deps => ({
  db: dbOf(kit), rpg: kit.rpg, moments: kit.rpgMoments, links: kit.rpgLinks, now: () => s.clock.now(), online: () => kit.client.online(),
  me, partner, seats: { a: 'm-a', b: partner === null ? null : 'm-b' }, buffOf: (id) => c.get('condition', id),
});
const picksOf = (kit: TestKit) => (): Picks => {
  const e = kit.read.expedition(EXP)!;
  const v = kit.seals.view<{ nodeId: string }>(sealCtx('route', EXP, e.at ?? 'start'), {});
  return { mine: v.mine?.payload.nodeId, theirs: v.theirs?.nodeId, theirsByFray: v.theirsByFray, bothLocked: v.bothLocked };
};
const wait = async (): Promise<void> => { await settle(); };
const exp = (d: Deps = A): ExpeditionDoc => expeditionIn(d, EXP)!;
/** Puts the party somewhere, or changes anything else about the expedition. */
const put = (over: Partial<ExpeditionDoc>): void => s.put(COLLECTIONS.expeditions, EXP, { ...exp(), ...over });
const doneRun = (id: string, kind: NodeKind, result: string, at = 1): void => s.put(COLLECTIONS.runs, id, {
  v: 1, id, kind, defId: 'd', level: 1, seedKey: `s|run:${id}`, origin: { expeditionId: EXP, nodeId: exp().map.start[0]! }, returnTo: '/', status: 'done',
  together: false, openedBy: 'm-a', openedAt: at, xpPct: 100, doneAt: at, outcome: { result, bundleKey: `run.${id}` } } satisfies RunDoc);
const openRun = (id: string, kind: NodeKind): RunDoc => {
  const doc = { v: 1, id, kind, defId: kind === 'trader' ? 'td-fx' : 'loot-cache', level: 1, seedKey: `s|run:${id}`, origin: { expeditionId: EXP, nodeId: exp().map.start[0]! },
    returnTo: '/', status: 'open' as const, together: false, openedBy: 'm-a', openedAt: 5, xpPct: 100 as const } satisfies RunDoc;
  s.put(COLLECTIONS.runs, id, doc);
  put({ openRunId: id, openNodeId: exp().map.start[0]! });
  return doc;
};

beforeEach(async () => {
  s = createFakeServer();
  ({ a, b } = seedCampaign(s, { expedition: true }));
  await Promise.all([a.enter(), b.enter()]);
  for (const kit of [a, b]) {
    await kit.store.loadAll();
    for (const coll of Object.values(COLL)) await kit.client.db.load(coll);
  }
  A = depsOf(a, 'm-a', 'm-b');
  B = depsOf(b, 'm-b', 'm-a');
  await settle();
});

describe('claims', () => {
  it('go to one phone, however both ask', async () => {
    for (const key of ['one', 'two', 'three']) {
      const won = await Promise.all([claim(A, EXP, key), claim(B, EXP, key)]);
      expect(won.filter(Boolean)).toHaveLength(1);
      expect(await claim(A, EXP, key)).toBe(false);
    }
    expect(Object.keys(tripIn(B, EXP).claims)).toHaveLength(3);
  });
  it('wait for a signal, and leave a newer document alone', async () => {
    a.client.setOnline(false);
    expect(await claim(A, EXP, 'x')).toBe(false);
    a.client.setOnline(true);
    expect(await claim(A, EXP, 'x')).toBe(true);
    s.put(COLL.trips, 'later', { v: 2, id: 'later', claims: {} });
    expect(await claim(A, 'later', 'x')).toBe(false);
  });
});

/** Walks both phones to the first fork of the map. */
async function toFork(): Promise<string[]> {
  const e = exp();
  let at: string | null = null;
  const path: string[] = [];
  let next = e.map.start;
  while (next.length < 2) { at = next[0]!; path.push(at); next = e.map.nodes.find((n) => n.id === at)!.next; }
  put({ at, path, forkSince: s.clock.now() });
  await settle();
  return next;
}

describe('a fork', () => {
  it('pays one pip, one count and one joint act when both pick the same way', async () => {
    const [way] = await toFork();
    const first = await openStop(A, EXP, way!, picksOf(a), wait);
    expect(first).toMatchObject({ blocked: 'vote' });
    await settle();
    await openStop(B, EXP, way!, picksOf(b), wait);
    await settle();
    await Promise.all([settleTrip(A, EXP, { picks: picksOf(a)(), arriving: true }), settleTrip(B, EXP, { picks: picksOf(b)(), arriving: true })]);
    await settle();
    expect(exp().tether).toBe(1);
    expect(a.read.counters()['rpg.insync']).toBe(1);
    const pairs = [...a.port.of('pairHalf'), ...b.port.of('pairHalf')].filter(([id]) => String(id).startsWith('route.'));
    expect(new Set(pairs.map(([id]) => id)).size).toBe(1);
    expect(exp().openRunId).not.toBeNull();
  });
  it('writes down whose pick won, the same on both phones', async () => {
    const ways = await toFork();
    await openStop(A, EXP, ways[0]!, picksOf(a), wait);
    await openStop(B, EXP, ways[1]!, picksOf(b), wait);
    await settle();
    await Promise.all([settleTrip(A, EXP, { picks: picksOf(a)(), arriving: true }), settleTrip(B, EXP, { picks: picksOf(b)(), arriving: true })]);
    const splits = Object.keys(tripIn(A, EXP).claims).filter((k) => k.startsWith('split.'));
    expect(splits).toHaveLength(1);
    expect(splits[0]!.endsWith(exp().lastRouteWonBy === 'm-a' ? '.a' : '.b')).toBe(true);
    expect(exp().tether).toBe(0);
  });
  it('gives both phones the same run when both go in at once', async () => {
    const [only] = exp().map.start;
    const both = await Promise.all([openStop(A, EXP, only!, picksOf(a), wait), openStop(B, EXP, only!, picksOf(b), wait)]);
    const ids = both.map((r) => ('runId' in r ? r.runId : null));
    expect(ids[0]).toBeTruthy();
    expect(new Set(ids).size).toBe(1);
  });
});

describe('after a stop', () => {
  it('spends the one charge of a buff once, and leaves meals and the rest alone', async () => {
    const one = (c.all('condition') as { id: string; charges?: number; scope?: string }[]).find((x) => x.charges === 1 && x.scope === 'untangling')
      ?? { id: 'patched' };
    const buffOf = (id: string) => (id === one.id ? { charges: 1, scope: 'untangling' } : {});
    A = { ...A, buffOf };
    B = { ...B, buffOf };
    put({ buffs: [one.id, 'meal-of-the-day', 'scouted'] });
    doneRun('r1', 'untangle', 'settled');
    await settle();
    await Promise.all([settleTrip(A, EXP, { picks: NO_PICKS, arriving: true }), settleTrip(B, EXP, { picks: NO_PICKS, arriving: true })]);
    await settle();
    expect(exp().buffs).toEqual(['meal-of-the-day', 'scouted']);
    // help switched on afterwards belongs to the next stop
    put({ supplies: { 'sturdy-patch': 1 } });
    await settle();
    expect(await readySupply(A, EXP, 'sturdy-patch', one.id)).toBe(true);
    await settleTrip(B, EXP, { picks: NO_PICKS, arriving: true });
    expect(exp().buffs).toContain(one.id);
    expect(await returnSupply(B, EXP, 'sturdy-patch', one.id)).toBe(true);
    expect(exp().supplies).toEqual({ 'sturdy-patch': 1 });
  });
  it('empties the bag once after a regroup, only when somebody walks back to the map', async () => {
    put({ supplies: { p: 2 }, buffs: ['kept'] });
    doneRun('r1', 'untangle', 'regroup');
    await settle();
    expect(regroupedRun(A, exp())?.id).toBe('r1');
    expect(await settleTrip(A, EXP, { picks: NO_PICKS, arriving: false })).toEqual({ tide: false });
    expect(exp().supplies).toEqual({ p: 2 });
    const tide = await Promise.all([settleTrip(A, EXP, { picks: NO_PICKS, arriving: true }), settleTrip(B, EXP, { picks: NO_PICKS, arriving: true })]);
    expect(tide.filter((t) => t.tide)).toHaveLength(1);
    await settle();
    expect(exp()).toMatchObject({ supplies: {}, buffs: ['kept'] });
    // packed again, looked again: nothing more is taken
    put({ supplies: { p: 1 } });
    await settle();
    await settleTrip(B, EXP, { picks: NO_PICKS, arriving: true });
    expect(exp().supplies).toEqual({ p: 1 });
  });
  it('leaves an open "Once more" alone', async () => {
    put({ supplies: { p: 2 } });
    doneRun('r1', 'untangle', 'regroup');
    openRun('r2', 'untangle');
    await settle();
    expect(await settleTrip(A, EXP, { picks: NO_PICKS, arriving: true })).toEqual({ tide: false });
    expect(exp().supplies).toEqual({ p: 2 });
  });
});

describe('packing', () => {
  const PATCH = 'sturdy-patch';
  const mats = (kit: TestKit): number => kit.read.materials()[PATCH] ?? 0;
  beforeEach(async () => { await a.rpg.grant({ mats: { [PATCH]: 3 } }, 'seed-mats'); await settle(); });

  it('takes exactly what was packed, from my own pockets, once', async () => {
    expect(await packPockets(A, EXP, [PATCH, PATCH, null], { [PATCH]: 3 })).toBe('aboard');
    expect(await packPockets(A, EXP, [PATCH, PATCH, PATCH], { [PATCH]: 1 })).toBe('aboard');
    await settle();
    expect([mats(a), mats(b)]).toEqual([1, 3]);
    expect(await packPockets(B, EXP, [PATCH, null, null], { [PATCH]: 3 })).toBe('aboard');
    expect(exp().supplies).toEqual({ [PATCH]: 3 });
    expect(mats(b)).toBe(2);
  });
  it.each(['spendMaterials', 'patchExpedition'] as const)('finishes the job after closing right before %s', async (step) => {
    const crash = { ...A, rpg: { ...A.rpg, spendMaterials: A.rpg.spendMaterials, patchExpedition: A.rpg.patchExpedition, [step]: () => Promise.reject(new OfflineError()) } };
    expect(await packPockets(crash, EXP, [PATCH, null, null], { [PATCH]: 3 })).toBe('waits');
    expect(tripIn(A, EXP).packed['m-a']).toMatchObject({ state: 'loading' });
    expect(await resumePacking(A, EXP)).toBe('aboard');
    expect(await resumePacking(A, EXP)).toBe('aboard');
    expect(mats(a)).toBe(2);
    expect(exp().supplies).toEqual({ [PATCH]: 1 });
  });
  it('loads once when the map opens while the pockets are still being loaded', async () => {
    await Promise.all([packPockets(A, EXP, [PATCH, null, null], { [PATCH]: 3 }), resumePacking(A, EXP), resumePacking(A, EXP)]);
    expect(await resumePacking(A, EXP)).toBe('aboard');
    expect(expeditionIn(A, EXP)!.supplies).toEqual({ [PATCH]: 1 });
  });
  it('packs without a signal once there is one again', async () => {
    a.client.setOnline(false);
    expect(await packPockets(A, EXP, [PATCH, null, null], { [PATCH]: 3 })).toBe('waits');
    a.client.setOnline(true);
    await settle();
    await settleTrip(A, EXP, { picks: NO_PICKS, arriving: false });
    expect(exp().supplies).toEqual({ [PATCH]: 1 });
  });
  it('clears the mark when the stock is gone, and may be tried again', async () => {
    expect(await packPockets(A, EXP, ['true-word', null, null], { 'true-word': 1 })).toBe('short');
    expect(tripIn(A, EXP).packed['m-a']).toBeUndefined();
    expect(await packPockets(A, EXP, [null, null, null], {})).toBe('empty');
    expect(await packPockets(A, EXP, [PATCH, null, null], { [PATCH]: 3 })).toBe('aboard');
  });
  it('sends leftovers back to whoever packed them, once', async () => {
    await packPockets(A, EXP, [PATCH, PATCH, null], { [PATCH]: 3 });
    await packPockets(B, EXP, [PATCH, null, null], { [PATCH]: 3 });
    put({ status: 'done', doneAt: s.clock.now(), supplies: { [PATCH]: 3 } });
    await settle();
    for (const d of [A, B, A, B]) await bringHome(d, EXP);
    await settle();
    expect([mats(a), mats(b)]).toEqual([3, 3]);
    expect(await packPockets(A, EXP, [PATCH, null, null], { [PATCH]: 3 })).toBe('aboard');
  });
  it('gives back what was paid for when the chart rolled up first', async () => {
    const crash = { ...A, rpg: { ...A.rpg, spendMaterials: A.rpg.spendMaterials, patchExpedition: () => Promise.reject(new OfflineError()) } };
    await packPockets(crash, EXP, [PATCH, null, null], { [PATCH]: 3 });
    put({ status: 'done', doneAt: s.clock.now() });
    await settle();
    expect(mats(a)).toBe(2);
    await bringHome(A, EXP);
    await bringHome(A, EXP);
    expect(mats(a)).toBe(3);
  });
});

describe('the digest', () => {
  it('is stored once and told once', async () => {
    const e = exp();
    put({ status: 'done', doneAt: s.clock.now(), path: [e.map.start[0]!], map: { ...e.map, nodes: e.map.nodes.map((n) => (n.id === e.map.finale ? { ...n, kind: 'scene' as const } : n)) } });
    doneRun('r1', 'scene', 'done');
    await settle();
    await Promise.all([A, B].map((d) => settleTrip(d, EXP, { picks: NO_PICKS, arriving: true, chapterTitle: 'Two Ends' })));
    await settle();
    expect(tripIn(B, EXP).digest?.route).toHaveLength(1);
    const posts = [...a.port.of('feed'), ...b.port.of('feed')];
    expect(posts).toHaveLength(1);
    expect(JSON.stringify(posts[0])).toContain('Leg 1 of Two Ends: tied off.');
  });
});

describe('follow-ups', () => {
  it('open one run from both phones', async () => {
    const e = exp();
    const start = e.map.start[0]!;
    const map = { ...e.map, nodes: e.map.nodes.map((n) => (n.id === start ? { ...n, tags: ['then:scene:sc-next'] } : n)) };
    put({ map, path: [start], at: start });
    await settle();
    const ask = (d: Deps) => pending({ exp: exp(d), chapter: undefined, tied: false, follow: tripIn(d, EXP).follow, runs: a.client.db.list<RunDoc>(COLLECTIONS.runs).map((x) => x.data), returnTo: d.links.expedition(EXP) })!;
    const [one, two] = await Promise.all([openFollowUp(A, EXP, ask(A), false), openFollowUp(B, EXP, ask(B), false)]);
    expect(one).toBe(two);
    await settle();
    expect(tripIn(B, EXP).follow).toEqual({ [start]: one });
    expect(ask(A).openRunId).toBe(one);
    await a.rpg.finishRun(one, { result: 'done', bundle: {} });
    expect(ask(A)).toBeNull();
    expect(exp().at).toBe(start);
  });
});

describe('Waymarks', () => {
  const draft = { text: ' <i>Mind</i>\nthe step ', stamp: null, onArrival: false };
  it('send one notice without the text, also when written without a signal', async () => {
    const node = exp().map.finale;
    a.client.setOnline(false);
    expect(await pinWaymark(A, exp(), node, draft, { heroName: 'Alder', partnerOnMap: false })).toBe('pinned');
    expect(marksIn(B, EXP)).toEqual([]);
    a.client.setOnline(true);
    await settle();
    expect(marksIn(B, EXP)).toMatchObject([{ text: '<i>Mind</i> the step', from: 'm-a', row: exp().map.nodes.find((n) => n.id === node)!.row }]);
    expect(await pinWaymark(A, exp(), node, { ...draft, text: 'again' }, { heroName: 'Alder', partnerOnMap: false })).toBe('pinned');
    const told = a.port.of('notice');
    expect(told).toHaveLength(1);
    expect(JSON.stringify(told)).not.toContain('Mind');
    expect(a.read.yarn().filter((y) => y.kind === 'waymark.left')).toHaveLength(1);
    await readWaymark(B, marksIn(B, EXP)[0]!);
    await settle();
    expect(marksIn(A, EXP)[0]).toMatchObject({ text: 'again', readAt: expect.any(Number) as number });
  });
  it('keep quiet when the partner is looking, need something to say, and stop at twelve', async () => {
    const e = exp();
    expect(await pinWaymark(A, e, e.map.finale, { ...draft, text: ' \u200B ' }, { heroName: 'Alder', partnerOnMap: true })).toBe('empty');
    const got: string[] = [];
    for (const n of e.map.nodes.slice(0, 13)) got.push(await pinWaymark(A, e, n.id, draft, { heroName: 'Alder', partnerOnMap: true }));
    expect(got.filter((r) => r === 'pinned')).toHaveLength(Math.min(12, e.map.nodes.length));
    if (e.map.nodes.length > 12) expect(got.at(-1)).toBe('full');
    expect(a.port.of('notice')).toHaveLength(0);
  });
});

describe('the stall', () => {
  const build = (level = 1): StallDoc => buildStall({
    runId: 'rt', expeditionId: EXP, seedKey: 's|run:rt', level, chapterIndex: 0, trader: null, index: c, held: {}, lately: [undefined, undefined],
    spare: { greetings: 7, shells: ['a teapot'] }, now: 1 });
  const stall = (d: Deps): StallDoc => d.db.get<StallDoc>(COLL.stalls, 'rt')!.data;
  beforeEach(async () => { openRun('rt', 'trader'); await settle(); });

  it('is the same stall on both phones', async () => {
    const other = vi.fn(() => ({ ...build(), shell: 'a jug' }));
    await Promise.all([setUpStall(A, 'rt', build), setUpStall(B, 'rt', other)]);
    await settle();
    expect(stall(A)).toEqual(stall(B));
    await setUpStall(B, 'rt', other);
    expect(other.mock.calls.length).toBeLessThanOrEqual(1);
  });
  it('charges once for the last copy, and gives each of us one', async () => {
    await setUpStall(A, 'rt', () => { const x = build(); return { ...x, goods: x.goods.map((g) => ({ ...g, limit: 1 })) }; });
    await settle();
    const good = stall(A).goods[0]!;
    const got = await Promise.all([buyGood(A, 'rt', good.id), buyGood(B, 'rt', good.id)]);
    await settle();
    expect(got.sort()).toEqual(['beaten', 'bought']);
    const spends = [...a.port.of('spendShells'), ...b.port.of('spendShells')];
    expect(new Set(spends.map((x) => JSON.stringify(x))).size).toBe(1);
    const n = good.k === 'mat' ? good.n : 0;
    const id = good.k === 'mat' ? good.materialId : '';
    expect([a.read.materials()[id], b.read.materials()[id]]).toEqual([n, n]);
    expect(Object.keys(stall(B).sold[good.id]!)).toEqual(['1']);
    expect(await buyGood(B, 'rt', good.id)).toBe('gone');
  });
  it('writes the sale down after closing between paying and noting it', async () => {
    await setUpStall(A, 'rt', build);
    const { id } = stall(A).goods[0]!;
    const crash = { ...A, db: { ...A.db, merge: () => Promise.reject(new Error('closed')) } };
    await expect(buyGood(crash, 'rt', id)).rejects.toThrow('closed');
    expect(await buyGood(A, 'rt', id)).toBe('bought');
    expect(stall(A).sold[id]).toEqual({ 1: 'm-a' });
  });
  it('says so when the purse is short or the signal is gone', async () => {
    await setUpStall(A, 'rt', build);
    a.port.purse = 0;
    expect(await buyGood(A, 'rt', 's0')).toBe('short');
    a.client.setOnline(false);
    expect(await buyGood(A, 'rt', 's0')).toBe('offline');
  });
  it('counts whoever stepped up to it', async () => {
    await setUpStall(A, 'rt', build);
    await settle();
    await stepUp(A, stall(A));
    await stepUp(B, stall(B));
    await settle();
    await finishTrader(A, 'rt');
    expect(a.read.receipt('run.rt')).toMatchObject({ took: ['m-a', 'm-b'], xp: 0 });
    expect(exp().at).toBe(exp().map.start[0]);
  });
});

describe('the cache', () => {
  it('opens once, whoever finishes and even when both do', async () => {
    const run = openRun('rc', 'cache');
    await settle();
    await liftLid(A, 'rc');
    await leanTo(B, 'rc', 1);
    await settle();
    const baskets = basketsOf(run.seedKey, 0);
    const got = await Promise.all([takeBasket(A, run, baskets[0], { tableId: 'loot-cache', finds: [] }), takeBasket(B, run, baskets[1], { tableId: 'loot-cache', finds: [] })]);
    await settle();
    expect(got.filter((r) => r.duplicate)).toHaveLength(1);
    expect(got[0]!.mats).toEqual(got[1]!.mats);
    expect(got[0]!.took).toEqual(['m-a', 'm-b']);
    const sum = (kit: TestKit) => baskets.map((k) => kit.read.materials()[k.materialId] ?? 0);
    expect(sum(a).some((n) => n > 0)).toBe(true);
  });
});

describe('memory', () => {
  it('knows what was broken down since the last look, and not what was given away', async () => {
    const r = await a.rpg.grant({ items: [itemSeed('fx-coat'), itemSeed('fx-coat')] }, 'coats', { to: 'm-a' });
    const [one, two] = r.items['m-a']!;
    await rememberKit(A, a.read.items());
    await a.rpg.breakDown(one!);
    await a.rpg.gift(two!);
    await settle();
    await rememberKit(A, a.read.items());
    expect(A.db.get<{ lately: { uid: string }[] }>(COLL.kitlog, 'm-a')!.data.lately.map((l) => l.uid)).toEqual([one]);
    a.client.setOnline(false);
    await rememberKit(A, []);
    expect(A.db.get<{ lately: unknown[] }>(COLL.kitlog, 'm-a')!.data.lately).toHaveLength(1);
  });
  it('sweeps stalls and chests a month after the end, and nothing else', async () => {
    openRun('rc', 'cache');
    s.put(COLL.stalls, 'rt', { v: 1, runId: 'rt', expeditionId: EXP, goods: [], sold: {}, here: {}, at: 1 });
    s.put(COLL.caches, 'rc', { v: 1, runId: 'rc', lean: {} });
    await settle();
    expect(await sweep(A)).toBe(0);
    put({ status: 'done', doneAt: s.clock.now() });
    await settle();
    expect(await sweep(A)).toBe(0);
    s.clock.advance(31 * DAY);
    await settle();
    expect(await sweep(A)).toBe(2);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { XP_REWARD } from '@/kits/rpg-engine';
import type { ConditionDef, ContentIndex, ExpeditionMap, MapNode, NodeKind } from '@/kits/rpg-engine';
import { COLLECTIONS, FRAY_ID, OFF_PATH_FULL_XP_RUNS, PRESENCE_GRACE_MS, TOGETHER_WAIT_MS } from './constants';
import { RpgError } from './errors';
import { createFakeServer, itemSeed, seedCampaign, settle, testContent } from './testing';
import type { FakeServer, TestKit } from './testing';
import type { Campaign, ExpeditionDoc, HeroDoc, ReceiptDoc, RunDoc, YarnDoc } from './types';

const EXP = 'x-ch-fx-0';
let s: FakeServer;
let a: TestKit;
let b: TestKit;

function start(o: Parameters<typeof seedCampaign>[1] = {}): void {
  s = createFakeServer();
  ({ a, b } = seedCampaign(s, o));
}
const docs = <T>(key: keyof typeof COLLECTIONS): { id: string; rev: number; data: T }[] => s.docs(COLLECTIONS[key]) as never;
const camp = (): Campaign => docs<Campaign>('campaign')[0]!.data;
const revs = (): string => JSON.stringify(Object.values(COLLECTIONS).map((c) => s.docs(c).map((d) => [d.id, d.rev])));
const reason = (p: Promise<unknown>): Promise<string> => p.then(() => 'resolved', (e: unknown) => (e instanceof RpgError ? e.reason : String(e)));

/** Replaces the map with a small one: one row per entry, every node linked to the whole next row. */
function chart(rows: NodeKind[][], tags: string[] = []): void {
  const nodes: MapNode[] = rows.flatMap((row, r) => row.map((kind, i) => ({
    id: `n${r}${'abc'[i]}`, row: r, lane: i as MapNode['lane'], kind, defId: kind === 'scene' ? 'sc-fx-one' : kind === 'camp' ? 'camp-fx' : 'fx-two-threads',
    next: (rows[r + 1] ?? []).map((_, j) => `n${r + 1}${'abc'[j]}`), ...(tags.length && kind === 'scene' ? { tags } : {}),
  })));
  const e = docs<ExpeditionDoc>('expeditions')[0]!;
  const map: ExpeditionMap = { ...e.data.map, nodes, start: nodes.filter((n) => n.row === 0).map((n) => n.id), finale: nodes[nodes.length - 1]!.id };
  s.put(COLLECTIONS.expeditions, e.id, { ...e.data, map });
}

describe('campaign and Tenders', () => {
  it('starts from nothing: each partner makes a Tender and takes a seat', async () => {
    s = createFakeServer();
    const { heroBuild, makeKit } = await import('./testing');
    a = makeKit(s.client({ id: 'm-a', name: 'Alder' }));
    b = makeKit(s.client({ id: 'm-b', name: 'Birch' }));
    expect(a.read.campaignView().status).toBe('none');
    await Promise.all([a.rpg.createHero(heroBuild('Pebble', 'breakwater')), b.rpg.createHero(heroBuild('Moss', 'whipcord'))]);
    await settle();
    expect(docs('campaign')).toHaveLength(1);
    expect(Object.values(camp().seats).sort()).toEqual(['m-a', 'm-b']);
    expect(docs<HeroDoc>('heroes').map((h) => h.data.name).sort()).toEqual(['Moss', 'Pebble']);
    expect(docs<YarnDoc>('yarn').filter((y) => y.data.kind === 'hero.sworn')).toHaveLength(2);
    expect(a.read.steps()).toMatchObject({ banked: 3, cap: 9, nextDay: true });
    expect(a.port.of('feed')).toHaveLength(1);
    const before = revs();
    await a.rpg.createHero(heroBuild('Somebody Else', 'kelpwright'));
    expect(revs()).toBe(before);
  });

  it('changes only what a hero may change, and keeps settings, Knacks and the Sway on the campaign', async () => {
    start({ level: 8 });
    await a.rpg.updateHero({ name: '  Fern  ', ...({ equip: { tool: 'x' }, memberId: 'm-b' } as object) });
    expect(docs<HeroDoc>('heroes')[0]!.data).toMatchObject({ name: 'Fern', memberId: 'm-a', equip: {} });
    await a.rpg.setSettings({ pace: 'weekends', dontWaitForMe: true });
    await settle();
    expect(b.read.settings()).toMatchObject({ pace: 'weekends', partnerSaysDontWait: true, dontWaitForMe: false });
    await a.rpg.pickKnack(8, 'kn-quiet-hands', { swayTo: 'm-b' });
    expect(camp()).toMatchObject({ knacks: ['kn-quiet-hands'], swayHeldBy: 'm-b' });
    await a.rpg.pickKnack(8, 'kn-quiet-hands');
    expect(await reason(a.rpg.pickKnack(8, 'kn-quick'))).toBe('stale');
    expect(await reason(a.rpg.pickKnack(16, 'kn-quick'))).toBe('not-available');
    expect(await reason(a.rpg.passSway('m-z'))).toBe('invalid');
    await a.rpg.passSway(null);
    expect(camp().swayHeldBy).toBeNull();
  });

  it('knottier needs the switch as well as the setting', async () => {
    start();
    await a.rpg.setSettings({ tuning: 'knottier', openTable: true });
    expect(a.read.settings()).toMatchObject({ tuning: 'standard', openTable: false });
    a.port.switches.add('custom.rpg.knottier').add('custom.rpg.open-table');
    expect(a.read.settings()).toMatchObject({ tuning: 'knottier', openTable: true });
  });

  it('ties a line, ends the story when no chapter follows, and names its star once', async () => {
    start();
    expect(await reason(a.rpg.nameStar('ch-fx', 'Early'))).toBe('not-available');
    await a.rpg.tieLine('ch-fx');
    await a.rpg.tieLine('ch-fx');
    await settle();
    expect(camp()).toMatchObject({ linesTied: ['ch-fx'], phase: 'tending', expeditionId: null });
    expect(a.read.counters()['rpg.chapters']).toBe(1);
    await a.rpg.nameStar('ch-fx', 'Button');
    await a.rpg.nameStar('ch-fx', 'Button');
    expect(await reason(b.rpg.nameStar('ch-fx', 'Other'))).toBe('stale');
    expect(camp().stars).toHaveLength(1);
  });

  it('fills the second place with the same Fray on both phones', () => {
    start({ heroes: 1 });
    const mine = a.read.snapshot()!;
    expect(mine.heroes.map((h) => h.build.memberId)).toEqual(['m-a', FRAY_ID]);
    expect(b.read.snapshot()).toEqual(mine);
    expect(a.read.party()).toMatchObject({ fray: true, waitsForPartner: false });
    expect(mine.heroes[1]!.build.calling).not.toBe('breakwater');
  });
});

describe('expeditions', () => {
  beforeEach(() => start({ expedition: false }));

  it('sets out once however often it is asked', async () => {
    const ids = await Promise.all([a, b].map((k) => k.rpg.startExpedition({ chapterId: 'ch-fx', index: 0, kind: 'story' })));
    expect(ids).toEqual([EXP, EXP]);
    expect(docs('expeditions')).toHaveLength(1);
    expect(camp().expeditionId).toBe(EXP);
    expect(docs<YarnDoc>('yarn').filter((y) => y.data.kind === 'expedition.set-out')).toHaveLength(1);
    expect(await reason(a.rpg.startExpedition({ chapterId: 'ch-fx', index: 1, kind: 'short' }))).toBe('stale');
    expect(await reason(a.rpg.startExpedition({ chapterId: 'ch-no', index: 0, kind: 'story' }))).toBe('not-available');
  });

  it('leaves the Far Lines, never the main path', async () => {
    const far = await a.rpg.startExpedition({ chapterId: 'ch-fx', index: 0, kind: 'far' });
    expect(camp()).toMatchObject({ farExpeditionId: far, farCount: 1 });
    await a.rpg.leaveExpedition(far);
    expect(camp().farExpeditionId).toBeNull();
    const story = await a.rpg.startExpedition({ chapterId: 'ch-fx', index: 0, kind: 'story' });
    expect(await reason(a.rpg.leaveExpedition(story))).toBe('invalid');
  });

  it('keeps patched values inside their limits', async () => {
    await a.rpg.startExpedition({ chapterId: 'ch-fx', index: 0, kind: 'story' });
    await a.rpg.patchExpedition(EXP, () => ({ tether: 9, paws: 99, grit: -2, supplies: { tea: 2, none: 0 }, buffs: Array.from({ length: 12 }, (_, i) => `b${i}`) }));
    const e = a.read.expedition()!;
    expect(e).toMatchObject({ tether: 5, paws: 3, grit: 0, supplies: { tea: 2 } });
    expect(e.buffs).toHaveLength(8);
    const before = revs();
    await a.rpg.patchExpedition(EXP, () => null);
    expect(revs()).toBe(before);
  });
});

describe('openNode', () => {
  beforeEach(() => start({ expedition: true }));

  it('costs one Step alone, none together, and none twice', async () => {
    chart([['untangle'], ['untangle'], ['scene']]);
    b.client.setOnline(false);
    const first = await a.rpg.openNode(EXP, 'n0a');
    expect(first).toMatchObject({ nodeId: 'n0a', decidedBy: 'only', resumed: false });
    expect(a.read.steps().banked).toBe(2);
    expect(await a.rpg.openNode(EXP, 'n0a')).toMatchObject({ runId: (first as { runId: string }).runId, resumed: true });
    expect(a.read.steps().banked).toBe(2);
    expect(await reason(a.rpg.openRun({ kind: 'untangle', defId: 'x', origin: { expeditionId: EXP, nodeId: 'n0a' }, returnTo: '/' }))).toBe('invalid');
  });

  it('is free while the partner is in the Adventure', async () => {
    chart([['untangle'], ['scene']]);
    b.client.env.presence.set({ rpg: 1 });
    await a.rpg.openNode(EXP, 'n0a');
    expect(a.read.steps().banked).toBe(3);
    expect(a.read.steps().freeNow).toBe(true);
  });

  it('with empty pockets leaves the pick at the fork, and no Step, run or move', async () => {
    chart([['untangle', 'scene'], ['scene']]);
    s.put(COLLECTIONS.steps, 'm-a', { v: 1, memberId: 'm-a', banked: 0, day: a.port.today(), spent: 3 });
    b.client.setOnline(false);
    const { expeditions, runs, steps } = COLLECTIONS;
    const before = JSON.stringify([expeditions, runs, steps].map((c) => s.docs(c)));
    expect(await a.rpg.openNode(EXP, 'n0a')).toEqual({ blocked: 'steps' });
    await settle();
    expect(JSON.stringify([expeditions, runs, steps].map((c) => s.docs(c)))).toBe(before);
    expect(a.read.reachable().myVote).toBe('n0a');
  });

  it('writes nothing at all with empty pockets where there is one way', async () => {
    chart([['untangle'], ['scene']]);
    s.put(COLLECTIONS.steps, 'm-a', { v: 1, memberId: 'm-a', banked: 0, day: a.port.today(), spent: 3 });
    b.client.setOnline(false);
    const before = revs();
    expect(await a.rpg.openNode(EXP, 'n0a')).toEqual({ blocked: 'steps' });
    await settle();
    expect(revs()).toBe(before);
  });

  it('waits for a second pick while the partner is in the app, then goes on by itself', async () => {
    chart([['untangle', 'scene'], ['scene']]);
    b.client.env.presence.set({ rpg: 1 });
    const r = await a.rpg.openNode(EXP, 'n0a');
    expect(r).toMatchObject({ blocked: 'vote' });
    await settle();
    expect(a.read.reachable()).toMatchObject({ myVote: 'n0a', partnerVoted: false });
    expect(b.read.reachable()).toMatchObject({ partnerVoted: true });
    expect(b.read.reachable().myVote).toBeUndefined();
    expect(a.port.of('notice')).toHaveLength(1);
    s.clock.advance(2 * 60 * 60 * 1000);
    expect(await a.rpg.openNode(EXP, 'n0a')).toMatchObject({ nodeId: 'n0a', decidedBy: 'solo' });
  });

  it('opens at once when both picks agree, and by coin when they do not', async () => {
    chart([['untangle', 'scene'], ['untangle', 'scene'], ['scene']]);
    a.client.env.presence.set({ rpg: 1 });
    b.client.env.presence.set({ rpg: 1 });
    await b.rpg.voteRoute(EXP, null, 'n0b');
    await settle();
    expect(await a.rpg.openNode(EXP, 'n0b')).toMatchObject({ nodeId: 'n0b', decidedBy: 'agreed' });
    const { runId } = (await a.rpg.openNode(EXP, 'n0b')) as { runId: string };
    await a.rpg.finishRun(runId, { result: 'cleared', bundle: {} });
    await b.rpg.voteRoute(EXP, 'n0b', 'n1b');
    await settle();
    const split = await a.rpg.openNode(EXP, 'n1a');
    expect(split).toMatchObject({ decidedBy: 'coin' });
    expect(docs<ExpeditionDoc>('expeditions')[0]!.data.lastRouteWonBy).toBe((split as { nodeId: string }).nodeId === 'n1a' ? 'm-a' : 'm-b');
  });

  describe('both tap at the same moment', () => {
    const tap = async (one: string, two: string): Promise<unknown[]> => {
      const out = await Promise.all([a.rpg.openNode(EXP, one), b.rpg.openNode(EXP, two)]);
      await settle();
      return out;
    };
    beforeEach(() => {
      chart([['untangle', 'scene'], ['untangle', 'scene'], ['scene']]);
      for (const k of [a, b]) k.enter();
    });

    it.each([['the same way', 'n0b', 'n0b'], ['two ways', 'n0a', 'n0b']])('%s: one run opens, and nobody pays', async (_, one, two) => {
      await tap(one, two);
      expect(docs('runs')).toHaveLength(1);
      const { openRunId, openNodeId, lastRouteWonBy } = docs<ExpeditionDoc>('expeditions')[0]!.data;
      expect(openRunId).toBe(docs('runs')[0]!.id);
      expect([one, two]).toContain(openNodeId);
      expect(lastRouteWonBy).toBe(one === two ? null : openNodeId === one ? 'm-a' : 'm-b');
      for (const k of [a, b]) {
        expect(k.read.reachable().openRunId).toBe(openRunId);
        expect(k.read.steps().banked).toBe(3);
      }
    });

    it('also when the two picks only meet later, without another tap', async () => {
      s = createFakeServer({ autoDeliver: false });
      ({ a, b } = seedCampaign(s, { expedition: true }));
      s.deliver();
      chart([['untangle', 'scene'], ['scene']]);
      s.deliver();
      for (const k of [a, b]) k.enter();
      expect(await tap('n0b', 'n0b')).toMatchObject([{ blocked: 'vote' }, { blocked: 'vote' }]);
      expect(docs('runs')).toHaveLength(0);
      s.deliver();
      await settle();
      s.deliver();
      await settle();
      expect(docs('runs')).toHaveLength(1);
      for (const k of [a, b]) expect(k.read.reachable().openRunId).toBe(docs('runs')[0]!.id);
    });

    it('a pick that was only left there never opens anything by itself', async () => {
      await a.rpg.voteRoute(EXP, null, 'n0a');
      await b.rpg.voteRoute(EXP, null, 'n0a');
      await settle();
      expect(docs('runs')).toHaveLength(0);
    });

    it('a pick that found no Step goes on once both are here', async () => {
      for (const id of ['m-a', 'm-b']) s.put(COLLECTIONS.steps, id, { v: 1, memberId: id, banked: 0, day: a.port.today(), spent: 3 });
      b.client.setOnline(false);
      s.clock.advance(PRESENCE_GRACE_MS + 1);
      expect(await a.rpg.openNode(EXP, 'n0a')).toEqual({ blocked: 'steps' });
      b.client.setOnline(true);
      await settle();
      expect(docs('runs')).toHaveLength(0);
      await b.rpg.voteRoute(EXP, null, 'n0a');
      await settle();
      expect(docs<ExpeditionDoc>('expeditions')[0]!.data.openNodeId).toBe('n0a');
    });
  });

  it('refuses offline and leaves no pick behind', async () => {
    chart([['untangle', 'scene'], ['scene']]);
    b.client.env.presence.set({ rpg: 1 });
    a.client.setOnline(false);
    expect(await reason(a.rpg.openNode(EXP, 'n0a'))).toBe('offline');
    expect(a.read.reachable().myVote).toBeUndefined();
    expect(a.client.outbox()).toBe(0);
  });

  it('lets a pick for a fork further on be changed, also when both are in', async () => {
    chart([['scene'], ['untangle', 'scene'], ['scene']]);
    await a.rpg.voteRoute(EXP, 'n0a', 'n1a');
    await b.rpg.voteRoute(EXP, 'n0a', 'n1b');
    await settle();
    await a.rpg.voteRoute(EXP, 'n0a', 'n1b');
    await settle();
    expect(b.read.routePick(EXP, 'n0a', 'm-a')).toBe('n1b');
  });

  it('tries the same stop again after a regroup: no new vote, no second Step, and the turn stays as it was', async () => {
    chart([['untangle', 'scene'], ['scene']]);
    await b.rpg.voteRoute(EXP, null, 'n0b');
    b.client.setOnline(false);
    const first = (await a.rpg.openNode(EXP, 'n0a')) as { runId: string; nodeId: string };
    const { lastRouteWonBy } = docs<ExpeditionDoc>('expeditions')[0]!.data;
    s.put(COLLECTIONS.runs, first.runId, { ...docs<RunDoc>('runs')[0]!.data, kind: 'scene' }); // finished without playing the fight out
    await a.rpg.finishRun(first.runId, { result: 'regroup', bundle: {} });
    expect(docs('seals')).toEqual([]);
    const { banked } = a.read.steps();
    expect(await a.rpg.openNode(EXP, first.nodeId)).toMatchObject({ nodeId: first.nodeId, decidedBy: 'solo', resumed: false });
    expect(a.read.steps().banked).toBe(banked);
    expect(docs<ExpeditionDoc>('expeditions')[0]!.data.lastRouteWonBy).toBe(lastRouteWonBy);
  });

  it('holds a Together moment for the partner, and lets go when they say so', async () => {
    chart([['snarl']]);
    b.client.setOnline(false);
    const r = await a.rpg.openNode(EXP, 'n0a');
    expect(r).toMatchObject({ blocked: 'waiting', until: s.clock.now() + TOGETHER_WAIT_MS });
    expect(a.read.steps().banked).toBe(3);
    const { runId } = r as { runId: string };
    await settle();
    expect(a.read.gate(runId).state).toBe('waiting');
    expect(a.port.of('notice')).toHaveLength(1);
    const { rev } = docs<RunDoc>('runs')[0]!;
    a.port.ashore = true;
    expect(a.read.gate(runId).state).toBe('released');
    a.port.ashore = false;
    b.client.setOnline(true);
    await b.rpg.setSettings({ dontWaitForMe: true });
    await settle();
    expect(a.read.gate(runId).state).toBe('released');
    await b.rpg.setSettings({ dontWaitForMe: false });
    await settle();
    b.client.env.presence.set({ rpg: 1 });
    expect(a.read.gate(runId).state).toBe('ready');
    b.client.env.presence.set({ rpg: null });
    s.clock.advance(TOGETHER_WAIT_MS);
    expect(a.read.gate(runId).state).toBe('released');
    expect(docs<RunDoc>('runs')[0]!.rev).toBe(rev);
  });
});

/** The test content with buffs of one use each, and one that lasts. */
function withBuffs(): ContentIndex {
  const base = testContent();
  const buff = (id: string, scope: 'untangling' | 'check', charges?: number): ConditionDef =>
    ({ id, name: id, desc: 'For tests.', kind: 'buff', scope, ...(charges ? { charges } : {}) });
  const buffs = [buff('for-knots', 'untangling', 1), buff('for-talk', 'check', 1), buff('for-good', 'check')];
  return { ...base, get: ((kind: string, id: string) => (kind === 'condition' ? buffs.find((d) => d.id === id) : undefined) ?? base.get(kind as 'condition', id)) as ContentIndex['get'] };
}

describe('what a stop uses up and brings aboard', () => {
  const ALL = ['for-knots', 'for-talk', 'for-good', 'unheard-of'];
  const buffs = (): string[] => a.read.expedition(EXP)!.buffs;
  beforeEach(async () => {
    start({ expedition: true, content: withBuffs() });
    chart([['scene'], ['scene'], ['scene']]);
    await a.rpg.patchExpedition(EXP, () => ({ buffs: ALL, tether: 1 }));
  });
  const go = async (node = 'n0a'): Promise<string> => ((await a.rpg.openNode(EXP, node)) as { runId: string }).runId;

  it('a scene that rolled uses up the buff for it, in the write that closes the run', async () => {
    const runId = await go();
    s.log.length = 0;
    await a.rpg.finishRun(runId, { result: 'cleared', bundle: {}, yarn: { band: 'clean' } });
    expect(buffs()).toEqual(['for-knots', 'for-good', 'unheard-of']);
    expect(s.log.filter((l) => l.ops.some((op) => op.coll === COLLECTIONS.expeditions))).toHaveLength(1);
  });

  it('a scene without a roll, and a sit-down, use up nothing', async () => {
    await a.rpg.finishRun(await go(), { result: 'regroup', bundle: {}, yarn: { band: 'setback' } });
    expect(buffs()).toEqual(ALL);
    await a.rpg.finishRun(await go(), { result: 'cleared', bundle: {} });
    expect(buffs()).toEqual(ALL);
  });

  it('keeps one that the run itself hands out', async () => {
    await a.rpg.finishRun(await go(), { result: 'cleared', bundle: {}, yarn: { band: 'clean' }, expedition: { buffs: ['for-talk', 'for-good', 'for-talk'] } });
    expect(buffs()).toEqual(['for-good', 'for-talk']);
  });

  it('a fight uses up the one for fights, also as the second half of a stop', async () => {
    await a.rpg.finishRun(await go(), { result: 'cleared', bundle: {} });
    const id = await a.rpg.openRun({ kind: 'untangle', defId: 'fx-two-threads', origin: { expeditionId: EXP, nodeId: 'n0a', then: true }, returnTo: '/' });
    const driver = a.driver(id);
    driver.start();
    await settle();
    const run = docs<RunDoc>('runs').find((r) => r.id === id)!.data;
    expect(run.battle!.state.tether).toBeGreaterThanOrEqual(1);
    s.put(COLLECTIONS.runs, id, { ...run, battle: { ...run.battle!, phase: 'done', round: 5, real: ['m-a'], state: { ...run.battle!.state, outcome: 'settled', tether: 4 } } });
    await settle();
    await a.rpg.finishRun(id, { result: 'settled', bundle: {} });
    expect(a.read.expedition(EXP)).toMatchObject({ at: 'n0a', path: ['n0a'], status: 'active', tether: 4, buffs: ['for-talk', 'for-good', 'unheard-of'] });
  });
});

describe('the second half of a stop', () => {
  const origin = (nodeId = 'n0a') => ({ expeditionId: EXP, nodeId, then: true as const });
  const more = (nodeId?: string): Promise<string> => a.rpg.openRun({ kind: 'scene', defId: 'sc-fx-one', origin: origin(nodeId), returnTo: '/', key: `then.${nodeId ?? 'n0a'}` });
  beforeEach(async () => {
    start({ expedition: true });
    chart([['scene'], ['scene'], ['scene']]);
    b.client.setOnline(false);
    await a.rpg.finishRun(((await a.rpg.openNode(EXP, 'n0a')) as { runId: string }).runId, { result: 'cleared', bundle: {} });
  });

  it('opens only behind them, once, and is neither a side run nor a Step', async () => {
    expect(await reason(more('n1a'))).toBe('invalid');
    const { banked, offPathToday } = a.read.steps();
    const before = a.read.expedition();
    const id = await more();
    expect(await more()).toBe(id);
    expect(await a.rpg.openRun({ kind: 'scene', defId: 'sc-fx-one', origin: origin(), returnTo: '/' })).toBe(id);
    expect(docs<RunDoc>('runs').find((r) => r.id === id)!.data).toMatchObject({ xpPct: 100, status: 'open', origin: origin() });
    expect(a.read.steps()).toMatchObject({ banked, offPathToday });
    expect(a.read.expedition()).toEqual(before);
  });

  it('brings home what it changed without moving them, unless they have gone on', async () => {
    const id = await more();
    const { path, at, openRunId } = a.read.expedition()!;
    const forkSince = a.read.expedition()!.forkSince;
    s.clock.advance(1000);
    await a.rpg.finishRun(id, { result: 'cleared', bundle: {}, expedition: { tether: 3 } });
    expect(a.read.expedition()).toMatchObject({ tether: 3, path, at, openRunId, forkSince });

    await a.rpg.finishRun(((await a.rpg.openNode(EXP, 'n1a')) as { runId: string }).runId, { result: 'cleared', bundle: {} });
    const late = await more('n1a');
    await a.rpg.openNode(EXP, 'n2a');
    const going = a.read.expedition();
    expect((await a.rpg.finishRun(late, { result: 'cleared', bundle: {}, expedition: { tether: 0 } })).xp).toBe(XP_REWARD.scene);
    expect(a.read.expedition()).toEqual(going);
  });
});

describe('pack', () => {
  const stock = (k: TestKit): number => k.read.stock(k.read.me()!, 'spare-line');
  beforeEach(async () => {
    start({ expedition: true });
    await a.rpg.grant({ mats: { 'spare-line': 3 } }, 'pockets');
    await settle();
  });

  it('moves materials aboard in one write, once for each of them', async () => {
    expect(await a.rpg.pack(EXP, { 'spare-line': 4 })).toBe(false);
    expect(stock(a)).toBe(3);
    s.log.length = 0;
    expect(await a.rpg.pack(EXP, { 'spare-line': 2, none: 0 })).toBe(true);
    expect(s.log).toHaveLength(1);
    expect(await a.rpg.pack(EXP, { 'spare-line': 1 })).toBe(true);
    await settle();
    expect(await b.rpg.pack(EXP, { 'spare-line': 1 })).toBe(true);
    await settle();
    expect(a.read.expedition()!.supplies).toEqual({ 'spare-line': 3 });
    expect([stock(a), stock(b)]).toEqual([1, 2]);
  });

  it('takes nothing for a trip that is over, for more than fits, or for empty pockets', async () => {
    expect(await a.rpg.pack(EXP, {})).toBe(true);
    await a.rpg.patchExpedition(EXP, () => ({ supplies: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`kind-${i}`, 1])) }));
    expect(await reason(a.rpg.pack(EXP, { 'spare-line': 1 }))).toBe('invalid');
    s.put(COLLECTIONS.expeditions, EXP, { ...docs<ExpeditionDoc>('expeditions')[0]!.data, status: 'done' });
    await settle();
    expect(await reason(a.rpg.pack(EXP, { 'spare-line': 1 }))).toBe('stale');
    expect(stock(a)).toBe(3);
  });
});

describe('finishRun', () => {
  beforeEach(() => start({ expedition: true }));
  const open = async (): Promise<string> => ((await a.rpg.openNode(EXP, 'n0a')) as { runId: string }).runId;

  it('pays once when both phones finish at the same moment', async () => {
    chart([['scene'], ['scene']]);
    b.client.env.presence.set({ rpg: 1 });
    const runId = await open();
    await settle();
    const bundle = { mats: { 'spare-line': 2 }, items: [itemSeed('fx-shell')], flags: { met: 1 }, codex: [{ kind: 'looseEnd', id: 'fx-sock' }] };
    const done = await Promise.all([a, b].map((k) => k.rpg.finishRun(runId, { result: 'cleared', bundle, took: ['m-a', 'm-b'] })));
    await settle();
    expect(done.map((r) => r.duplicate).sort()).toEqual([false, true]);
    expect({ ...done[0]!, duplicate: false }).toEqual({ ...done[1]!, duplicate: false });
    const xp = Math.floor((XP_REWARD.scene * 125) / 100);
    expect(camp().partyXp).toBe(xp);
    expect(docs('items')).toHaveLength(2);
    expect(docs<YarnDoc>('yarn').filter((y) => y.data.kind === 'run.scene')).toHaveLength(1);
    for (const k of [a, b]) expect(k.read.stock(k.read.me()!, 'spare-line')).toBe(2);
    expect(a.read.counters()).toMatchObject({ 'rpg.nodes': 1, 'rpg.together': 1 });
    expect(a.read.flags('ch-fx')).toEqual({ met: 1 });
    expect(a.read.codex('looseEnd')['fx-sock']).toMatchObject({ count: 1, by: 'both' });
    expect(a.read.expedition()).toMatchObject({ at: 'n0a', path: ['n0a'], openRunId: null });
    expect(docs<ReceiptDoc>('receipts').some((r) => r.id === `joint.run.${runId}`)).toBe(true);
  });

  it('is celebrated once on each phone, whoever wrote it', async () => {
    chart([['scene'], ['scene']]);
    b.client.env.presence.set({ rpg: 1 });
    const runId = await open();
    await settle();
    const seen = [a, b].map((k) => {
      const list: string[] = [];
      k.onMoment((m) => { if (m.t !== 'partner-arrived') list.push(m.t); });
      return list;
    });
    const leave = b.enterRun(runId);
    const finish = (k: TestKit): Promise<unknown> => k.rpg.finishRun(runId, { result: 'cleared', bundle: { xp: 5000 }, took: ['m-a', 'm-b'] });
    await finish(a);
    await settle();
    expect(seen).toEqual([['drops', 'level-up'], ['drops', 'level-up']]);
    await Promise.all([finish(a), finish(b)]);
    leave();
    b.enterRun(runId);
    await settle();
    expect(seen).toEqual([['drops', 'level-up'], ['drops', 'level-up']]);
    expect(b.port.of('feed')).toHaveLength(0); // the post is one for the two of them
  });

  it('is also news to a phone that asked a moment too late, but not days later', async () => {
    chart([['scene'], ['scene']]);
    const runId = await open();
    const seen: string[] = [];
    b.onMoment((m) => seen.push(m.t));
    await a.rpg.finishRun(runId, { result: 'cleared', bundle: {} });
    await settle();
    expect(seen).toEqual([]);
    await b.rpg.finishRun(runId, { result: 'cleared', bundle: {} });
    expect(seen).toEqual(['drops']);
    const late = ((await a.rpg.openNode(EXP, 'n1a')) as { runId: string }).runId;
    await a.rpg.finishRun(late, { result: 'cleared', bundle: {} });
    s.clock.advance(TOGETHER_WAIT_MS);
    await b.rpg.finishRun(late, { result: 'cleared', bundle: {} });
    expect(seen).toEqual(['drops']);
  });

  it('derives everything afresh when the campaign moves underneath it', async () => {
    chart([['scene'], ['scene']]);
    const runId = await open();
    let injected = false;
    s.intercept((ops) => {
      if (injected || !ops.some((op) => op.id === `run.${runId}`)) return;
      injected = true;
      s.put(COLLECTIONS.campaign, 'main', { ...camp(), partyXp: 100 });
    });
    s.log.length = 0;
    await a.rpg.finishRun(runId, { result: 'cleared', bundle: {} });
    expect(s.log.map((l) => l.ok)).toEqual([false, true]);
    expect(s.log[0]!.ops.some((op) => s.log[1]!.ops.includes(op))).toBe(false);
    expect(camp().partyXp).toBe(100 + XP_REWARD.scene);
  });

  it('a regroup pays nothing, stays put, and is free to try again', async () => {
    chart([['scene'], ['scene']]);
    b.client.setOnline(false);
    const runId = await open();
    const r = await a.rpg.finishRun(runId, { result: 'regroup', bundle: {} });
    expect(r.xp).toBe(0);
    expect(a.read.expedition()).toMatchObject({ at: null, openRunId: null, paid: ['n0a'] });
    expect(docs<YarnDoc>('yarn').some((y) => y.data.kind === 'run.regroup')).toBe(true);
    await open();
    expect(a.read.steps().banked).toBe(2);
  });

  it('still pays the pair when a screen has asked for its half before the run is finished', async () => {
    chart([['scene'], ['scene']]);
    b.client.env.presence.set({ rpg: 1 });
    const runId = await open();
    await settle();
    await a.rpgMoments.jointAct(`run.${runId}`, 'rpg-story');
    const noted = docs<ReceiptDoc>('receipts').find((r) => r.id === `joint.run.${runId}`)!.data;
    const r = await b.rpg.finishRun(runId, { result: 'cleared', bundle: {}, took: ['m-a', 'm-b'] });
    expect(r).toMatchObject({ duplicate: false, took: ['m-a', 'm-b'] });
    expect(a.read.expedition()).toMatchObject({ at: 'n0a', openRunId: null });
    expect(docs<ReceiptDoc>('receipts').find((x) => x.id === `joint.run.${runId}`)!.data).toMatchObject({ at: noted.at, joint: { moduleId: 'rpg-story' } });
  });

  it('a sit-down keeps how far they got, and nothing that reads as a result', async () => {
    chart([['scene'], ['scene']]);
    const runId = await open();
    await a.rpg.finishRun(runId, { result: 'regroup', bundle: {}, yarn: { rounds: 6, closest: 3, best: 40, band: 'clean' } });
    expect(docs<YarnDoc>('yarn').find((y) => y.data.kind === 'run.regroup')!.data.data).toEqual({ defId: 'sc-fx-one', runId, fray: 1, rounds: 6, closest: 3 });
  });

  it('leaves a line that can be counted at a stall and at a box, and says nothing of Fray in it', async () => {
    chart([['trader'], ['cache'], ['scene']]);
    for (const [node, result, yarn] of [['n0a', 'left', { bought: 2, shell: 'pin' }], ['n1a', 'cleared', { pick: 'lid' }]] as const) {
      const { runId } = (await a.rpg.openNode(EXP, node)) as { runId: string };
      await a.rpg.finishRun(runId, { result, bundle: {}, yarn });
    }
    const lines = docs<YarnDoc>('yarn').map((y) => y.data).filter((y) => y.kind === 'run.trader' || y.kind === 'run.cache');
    expect(lines).toMatchObject([
      { kind: 'run.trader', by: 'm-a', chapterId: 'ch-fx', data: { result: 'left', bought: 2, shell: 'pin' } }, { kind: 'run.cache', by: 'm-a', data: { result: 'cleared', pick: 'lid' } },
    ]);
    for (const y of lines) expect(y.data).not.toHaveProperty('fray');
  });

  it('a retried Together moment does not wait a second day', async () => {
    chart([['snarl']]);
    b.client.setOnline(false);
    const { runId } = (await a.rpg.openNode(EXP, 'n0a')) as { runId: string };
    s.put(COLLECTIONS.runs, runId, { ...docs<RunDoc>('runs')[0]!.data, kind: 'scene' }); // finished without playing the fight out
    await a.rpg.finishRun(runId, { result: 'regroup', bundle: {} });
    expect(await a.rpg.openNode(EXP, 'n0a')).toMatchObject({ nodeId: 'n0a', resumed: false });
  });

  it('ends an expedition at its finale', async () => {
    chart([['scene']]);
    await a.rpg.finishRun(await open(), { result: 'cleared', bundle: {} });
    expect(camp()).toMatchObject({ expeditionId: null, expeditionsDone: { 'ch-fx': 1 } });
    expect(docs<ExpeditionDoc>('expeditions')[0]!.data.status).toBe('done');
    expect(await a.rpg.startExpedition({ chapterId: 'ch-fx', index: 1, kind: 'short' })).toBe('x-ch-fx-1');
  });

  it('ties the line with the tie-up scene', async () => {
    const run = await a.rpg.openRun({ kind: 'tieup', defId: 'sc-fx-end', origin: { free: true }, returnTo: '/f/rpg-hub' });
    await settle();
    const seen: string[] = [];
    a.onMoment((m) => seen.push(m.t));
    const beside: string[] = [];
    b.onMoment((m) => beside.push(m.t));
    b.enterRun(run);
    await a.rpg.finishRun(run, { result: 'cleared', bundle: {} });
    await settle();
    expect(camp()).toMatchObject({ linesTied: ['ch-fx'], phase: 'tending' });
    for (const list of [seen, beside]) expect(list.filter((m) => m === 'line-tied')).toHaveLength(1);
    expect(docs<YarnDoc>('yarn').filter((y) => y.data.kind === 'line.tied')).toHaveLength(1);
  });

  it('halves XP from the seventh lone run off the path, never the loot', async () => {
    const paid: number[] = [];
    for (let i = 0; i <= OFF_PATH_FULL_XP_RUNS; i++) {
      const id = await a.rpg.openRun({ kind: 'untangle', defId: 'fx-two-threads', origin: { free: true }, returnTo: '/' });
      expect(docs<RunDoc>('runs').find((r) => r.id === id)!.data.xpPct).toBe(i < OFF_PATH_FULL_XP_RUNS ? 100 : 50);
      s.put(COLLECTIONS.runs, id, { ...docs<RunDoc>('runs').find((r) => r.id === id)!.data, kind: 'scene' });
      const r = await a.rpg.finishRun(id, { result: 'settled', bundle: { xp: 10, mats: { 'spare-line': 1 } } });
      paid.push(r.xp);
      expect(r.mats['m-a']).toEqual({ 'spare-line': 1 });
    }
    expect(paid).toEqual([10, 10, 10, 10, 10, 10, 5]);
    expect(a.read.steps().offPathToday).toBe(7);
  });

  it('gives Fray nothing to carry', async () => {
    start({ heroes: 1, expedition: true });
    chart([['scene']]);
    const runId = await open();
    const r = await a.rpg.finishRun(runId, { result: 'cleared', bundle: { mats: { 'spare-line': 1 }, loot: [{ tableId: 'fx-loot-node', level: 1 }] } });
    expect(Object.keys(r.mats)).toEqual(['m-a']);
    expect(docs<{ ownerId: string }>('items').map((i) => i.data.ownerId)).toEqual(['m-a']);
    expect(await a.rpgMoments.jointAct(`run.${runId}`, 'rpg-story')).toMatchObject({ pearls: 0, shells: 0 });
    expect(a.port.of('pairHalf')).toHaveLength(0);
  });

  it('refuses a fight that is not over, and an unknown run', async () => {
    chart([['untangle']]);
    expect(await reason(a.rpg.finishRun(await open(), { result: 'settled', bundle: {} }))).toBe('invalid');
    expect(await reason(a.rpg.finishRun('nope', { result: 'x', bundle: {} }))).toBe('not-found');
  });

  it('announces a new level once, with a Yarn line and a post at five', async () => {
    const seen: unknown[] = [];
    a.onMoment((m) => { if (m.t === 'level-up') seen.push([m.from, m.to]); });
    await a.rpg.grant({ xp: 5000 }, 'big');
    await a.rpg.grant({ xp: 5000 }, 'big');
    await settle();
    expect(seen).toHaveLength(1);
    expect(docs<YarnDoc>('yarn').filter((y) => y.data.kind === 'level.up')).toHaveLength(1);
    expect(a.port.of('feed').length).toBeGreaterThan(0);
  });
});

describe('offline and older builds', () => {
  it('refuses shared writes offline and changes nothing on this phone', async () => {
    start({ expedition: true });
    chart([['scene'], ['scene']]);
    a.client.setOnline(false);
    const before = JSON.stringify(Object.values(COLLECTIONS).map((c) => a.client.db.list(c)));
    for (const p of [
      a.rpg.openNode(EXP, 'n0a'), a.rpg.grant({ xp: 1 }, 'k'), a.rpg.setSettings({ pace: 'weekends' }), a.rpg.updateHero({ name: 'X' }),
      a.rpg.spendMaterials({}, 'free'),
    ]) expect(await reason(p)).toBe('offline');
    expect(JSON.stringify(Object.values(COLLECTIONS).map((c) => a.client.db.list(c)))).toBe(before);
  });

  it('writes nothing while a newer document is about', async () => {
    start({ expedition: true });
    chart([['scene'], ['scene']]);
    s.put(COLLECTIONS.codex, 'splice.new', { v: 99, kind: 'splice', id: 'new', count: 1 });
    const before = revs();
    expect(a.read.campaignView()).toEqual({ campaign: null, status: 'needs-update' });
    for (const p of [
      a.rpg.openNode(EXP, 'n0a'), a.rpg.grant({ xp: 1 }, 'k'), a.rpg.setFlag('ch-fx', 'f'), a.rpg.say({ by: 'm-a', kind: 'errand', chapterId: 'ch-fx', data: {} }),
      a.rpg.setOrders({ stance: 'steady', rules: [] }), a.seals.lock('plan.x', {}, { actions: [] }), a.rpg.contribute('galley', { mats: {} }, 'p1'),
      a.rpg.buy({ key: 'b', shells: 5, bundle: {}, moduleId: 'rpg-gear', itemRef: 'x' }), a.rpgMoments.spendShells(5, 'rpg-gear', 'x', 'k'),
    ]) expect(await reason(p)).toBe('needs-update');
    a.rpgMoments.bump('rpg.fish');
    await a.rpgMoments.waiting('plan', 'r1', '/f/rpg-hub');
    await a.sync.run();
    await settle();
    expect(revs()).toBe(before);
    expect(a.port.purse).toBe(1000);
  });
});

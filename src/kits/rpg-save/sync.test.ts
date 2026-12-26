import { beforeEach, describe, expect, it } from 'vitest';
import { ENGINE_V } from '@/kits/rpg-engine';
import { resumeStory } from './campaign';
import { COLLECTIONS, DAY_MS, DRAFT_QUIET_MS, PRESENCE_GRACE_MS } from './constants';
import { DRAFTS_KEY } from './device';
import { RpgError } from './errors';
import { ALDER, createFakeServer, itemSeed, makeKit, seedCampaign, settle } from './testing';
import type { FakeServer, TestKit } from './testing';
import type { Campaign, ReceiptDoc, SealDoc, YarnDoc } from './types';
import { YARN_COUNTED, YARN_KINDS } from './yarnKinds';

let s: FakeServer;
let a: TestKit;
let b: TestKit;
beforeEach(() => {
  s = createFakeServer();
  ({ a, b } = seedCampaign(s));
});
const docs = <T>(key: keyof typeof COLLECTIONS): { id: string; rev: number; data: T }[] => s.docs(COLLECTIONS[key]) as never;
const reason = (p: Promise<unknown>): Promise<string> => p.then(() => 'resolved', (e: unknown) => (e instanceof RpgError ? e.reason : String(e)));
const session = async (k: TestKit): Promise<void> => { k.sync.reset(); await k.sync.run(); await settle(); };

describe('seals between two phones', () => {
  it('open together, and not before', async () => {
    await a.seals.lock('kettle.1', {}, 'the pier');
    await settle();
    expect(b.seals.view('kettle.1')).toMatchObject({ status: 'theirs-sealed', theirsLocked: true });
    expect(b.seals.view('kettle.1').theirs).toBeUndefined();
    await b.seals.lock('kettle.1', {}, 'the ferry');
    await settle();
    expect(a.seals.view('kettle.1').theirs).toBe('the ferry');
    expect(b.seals.view('kettle.1').theirs).toBe('the pier');
    expect(await reason(a.seals.unlock('kettle.1', {}))).toBe('stale');
    expect(await reason(a.seals.lock('kettle.1', {}, 'no, the harbor'))).toBe('stale');
    await a.seals.lock('kettle.1', {}, 'the pier');
  });

  it('keep a draft, and deliver a lock made offline', async () => {
    a.client.setOnline(false);
    a.seals.draft('kettle.2', {}, 'half a thou');
    a.seals.draft('kettle.2', {}, 'half a thought');
    expect(a.seals.view<string>('kettle.2').mine).toEqual({ payload: 'half a thought', locked: false });
    s.clock.advance(DRAFT_QUIET_MS);
    await settle();
    await a.seals.lock('kettle.2', {}, 'a whole thought');
    expect(docs('seals')).toEqual([]);
    a.client.setOnline(true);
    await settle();
    expect(docs<SealDoc>('seals')[0]!.data).toMatchObject({ payload: 'a whole thought', locked: true, by: 'm-a' });
    expect(await reason(a.seals.lock('kettle.3', {}, 'x'.repeat(2100)))).toBe('invalid');
  });

  it('carry a half-made answer through a reload, and only that', async () => {
    /** A new page on the same phone: what the old one had queued but not stored is gone, this phone's own storage is not. */
    const reopen = async (): Promise<TestKit> => {
      a.client.setOnline(false);
      a.seals.keepDrafts();
      const page = s.client(ALDER);
      page.env.device.set(DRAFTS_KEY, a.client.env.device.get(DRAFTS_KEY) ?? '');
      const next = makeKit(page);
      next.enter();
      await settle();
      return next;
    };
    a.seals.draft('kettle.5', { runId: 'r5' }, 'half a thou');
    a.seals.draft('kettle.6', { strict: true }, 'for my eyes');
    a = await reopen();
    expect(a.seals.view('kettle.5').mine).toEqual({ payload: 'half a thou', locked: false });
    expect(a.seals.view('kettle.6', { strict: true }).mine).toEqual({ payload: 'for my eyes', locked: false });
    expect(a.client.env.device.get(DRAFTS_KEY)).toBe('');
    s.clock.advance(DRAFT_QUIET_MS);
    await settle();
    expect(JSON.stringify(b.client.db.list(COLLECTIONS.seals))).not.toContain('for my eyes');

    // sealed since: the leftover does not come back
    await a.seals.lock('kettle.5', {}, 'the pier');
    await settle();
    a.client.env.device.set(DRAFTS_KEY, JSON.stringify([{ ctx: 'kettle.5', memberId: 'm-a', o: {}, payload: 'an older idea', at: s.clock.now() }]));
    a = await reopen();
    expect(a.seals.view('kettle.5').mine).toEqual({ payload: 'the pier', locked: true });
  });

  it('strict: the other phone never even has the answer', async () => {
    await a.seals.lock('vote.1', { strict: true }, 'secret');
    await settle();
    expect(JSON.stringify(b.client.db.list(COLLECTIONS.seals))).not.toContain('secret');
    expect(b.seals.view('vote.1', { strict: true })).toMatchObject({ status: 'theirs-sealed' });
    await b.seals.lock('vote.1', { strict: true }, 'also');
    await settle();
    expect(b.seals.view('vote.1', { strict: true }).theirs).toBe('secret');
  });
});

describe('presence', () => {
  it('hides a short gap, says hello once, and lets go after it', async () => {
    const seen: string[] = [];
    a.onMoment((m) => seen.push(m.t));
    b.client.env.presence.set({ rpg: 1 });
    expect(a.here.partnerHere()).toBe(true);
    b.client.env.presence.set({ rpg: null });
    expect(a.here.partnerHere()).toBe(true);
    b.client.env.presence.set({ rpg: 1 });
    s.clock.advance(PRESENCE_GRACE_MS * 2);
    expect(a.here.partnerHere()).toBe(true);
    b.client.env.presence.set({ rpg: null });
    s.clock.advance(PRESENCE_GRACE_MS);
    expect(a.here.partnerHere()).toBe(false);
    s.clock.advance(PRESENCE_GRACE_MS * 3);
    expect(a.here.partnerHere()).toBe(false);
    expect(seen.filter((m) => m === 'partner-arrived').length).toBeLessThanOrEqual(1);
  });
});

describe('moments', () => {
  it('sends one notice however often it is asked, and clears it', async () => {
    for (let i = 0; i < 3; i++) await a.rpgMoments.waiting('plan', 'r1', '/f/rpg-battle/r/r1');
    await Promise.all([1, 2].map(() => a.rpgMoments.waiting('plan', 'r1', '/f/rpg-battle/r/r1')));
    expect(a.port.of('notice')).toHaveLength(1);
    expect(a.port.of('notice')[0]![0]).toMatchObject({ cls: 'turn', moduleId: 'rpg-battle', tag: 'rpg.r1', body: 'Alder has sealed a move. Yours opens it.' });
    await a.rpgMoments.resolved('r1');
    expect(a.port.of('resolveNotice')).toHaveLength(1);
    await a.rpgMoments.waiting('plan', 'r1', '/f/rpg-battle/r/r1');
    expect(a.port.of('notice')).toHaveLength(2);
  });

  it('pays a Pearl half to the partner on a later day', async () => {
    b.client.setOnline(false);
    expect(await a.rpgMoments.jointAct('craft.1', 'rpg-gear')).toMatchObject({ pearls: 0 });
    s.clock.advance(DAY_MS);
    b.client.setOnline(true);
    await settle();
    await session(b);
    expect(b.port.of('pairHalf')).toEqual([['craft.1', 'rpg-gear', true]]);
    await session(b);
    await session(a);
    expect(b.port.of('pairHalf')).toHaveLength(1);
    expect(a.port.of('pairHalf')).toHaveLength(1);
    expect(docs<ReceiptDoc>('receipts').find((r) => r.id === 'joint.craft.1')!.data.joint!.claimed).toEqual({ 'm-a': expect.any(Number), 'm-b': expect.any(Number) });
  });

  it('counts for the raft from both phones, spends once per key', async () => {
    a.rpgMoments.bump('rpg.fish');
    b.rpgMoments.bump('rpg.fish', 2);
    await settle();
    expect(a.read.counters()['rpg.fish']).toBe(3);
    expect(await a.rpgMoments.spendShells(10, 'rpg-gear', 'x', 'k')).toBe('ok');
    expect(await a.rpgMoments.spendShells(10, 'rpg-gear', 'x', 'k')).toBe('ok');
    expect(a.port.purse).toBe(990);
  });
});

describe('background sync', () => {
  it('claims each milestone once for each of us', async () => {
    ({ a, b } = seedCampaign((s = createFakeServer()), { level: 20 }));
    await a.rpg.tieLine('ch-fx');
    await settle();
    for (const k of [a, b, a, b]) await session(k);
    for (const k of [a, b]) {
      const keys = k.port.of('grantKey').map((c) => String(c[1])).sort();
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys).toEqual(expect.arrayContaining(['level.10', 'level.20', 'finale']));
    }
  });

  it('raises the versions this build brings', async () => {
    const camp = docs<Campaign>('campaign')[0]!.data;
    s.put(COLLECTIONS.campaign, 'main', { ...camp, engineV: 0, contentV: 0 });
    await session(a);
    expect(docs<Campaign>('campaign')[0]!.data.engineV).toBe(ENGINE_V);
  });

  it('moves on when a build brings the next chapter', async () => {
    const camp = docs<Campaign>('campaign')[0]!.data;
    await a.rpg.tieLine('ch-fx');
    await settle();
    await session(a);
    expect(docs<Campaign>('campaign')[0]!.data).toMatchObject({ phase: 'tending', chapterId: 'ch-fx' });
    const chapters = [{ id: 'ch-fx', index: 0, regionId: 'rg', available: true }, { id: 'ch-new', index: 1, regionId: 'rg', available: true }];
    const tied: Campaign = { ...camp, phase: 'tending', linesTied: ['ch-fx'] };
    expect(resumeStory(tied, chapters)).toMatchObject({ phase: 'chapter', chapterId: 'ch-new', linesTied: ['ch-fx'] });
    expect(resumeStory(tied, [chapters[0]!, { ...chapters[1]!, available: false }])).toBeNull();
    expect(resumeStory({ ...tied, phase: 'chapter' }, chapters)).toBeNull();
    Object.assign(a.env.content, { chapters });
    await session(a);
    expect(docs<Campaign>('campaign')[0]!.data).toMatchObject({ phase: 'chapter', chapterId: 'ch-new' });
  });

  it('takes away a notice to me whose cause is over, and leaves the others', async () => {
    const run = await a.rpg.openRun({ kind: 'scene', defId: 'x', origin: { free: true }, returnTo: '/' });
    for (const tag of [run, 'still-open']) await a.rpgMoments.waiting('plan', tag, '/f/rpg-hub');
    s.put(COLLECTIONS.runs, run, { ...a.read.run(run)!, status: 'done', doneAt: s.clock.now() });
    await session(a);
    expect(a.port.of('resolveNotice')).toEqual([]);
    await session(b);
    expect(b.port.of('resolveNotice')).toEqual([[`rpg.${run}`]]);
  });

  it('clears what is old, keeps every key that still protects something', async () => {
    const run = await a.rpg.openRun({ kind: 'scene', defId: 'x', origin: { free: true }, returnTo: '/' });
    await a.rpg.finishRun(run, { result: 'ok', bundle: { xp: 5 }, took: ['m-a', 'm-b'] });
    await a.rpg.finishRun(await a.rpg.openRun({ kind: 'cache', defId: 'x', origin: { free: true }, returnTo: '/' }), { result: 'ok', bundle: {} });
    const told = (): string[] => docs<YarnDoc>('yarn').map((y) => y.data.kind).filter((k) => k.startsWith('run.'));
    expect(told().sort()).toEqual(['run.cache', 'run.scene']);
    await a.rpg.grant({ items: [itemSeed('fx-coat')] }, 'coat', { to: 'm-a' });
    const { uid } = a.read.items({ ownerId: 'm-a' })[0]!;
    await a.rpg.breakDown(uid);
    await a.rpgMoments.jointAct(`run.${run}`, 'rpg-story');
    await a.rpgMoments.jointAct('half', 'rpg-story');
    await b.rpgMoments.jointAct(`run.${run}`, 'rpg-story');
    await a.seals.lock('kettle.9', {}, 'old');
    s.put(COLLECTIONS.timers, 't-old', { v: 1, id: 't-old', ownerId: 'm-a', kind: 'errand', startedAt: 1, durationMs: 1, seedKey: 'x', payload: {}, status: 'claimed', claimed: { by: 'm-a', at: s.clock.now(), receiptKey: 'timer.t-old' } });
    await settle();
    await session(a);
    expect(docs('runs')).toHaveLength(2);
    expect(told()).toHaveLength(2);
    s.clock.advance(31 * DAY_MS);
    // Birch is away, so the half that is still open for them has to stay
    b.client.setOnline(false);
    await session(a);
    expect([docs('runs'), docs('seals'), docs('timers')]).toEqual([[], [], []]);
    expect(told()).toEqual(['run.scene']);
    const left = Object.fromEntries(docs<ReceiptDoc>('receipts').map((r) => [r.id, r.data]));
    expect(left[`run.${run}`]).toMatchObject({ slim: true });
    expect(left['grant.coat']).toMatchObject({ slim: true });
    expect(left[`break.${uid}`]).toBeUndefined();
    expect(left[`joint.run.${run}`]).toBeUndefined();
    expect(left['joint.half']).toBeDefined();
    const xp = docs<Campaign>('campaign')[0]!.data.partyXp;
    expect(await a.rpg.grant({ items: [itemSeed('fx-coat')], xp: 9 }, 'coat', { to: 'm-a' })).toMatchObject({ duplicate: true });
    expect(a.read.items({ ownerId: 'm-a' })).toEqual([]);
    expect(docs<Campaign>('campaign')[0]!.data.partyXp).toBe(xp);
    expect(await reason(a.rpg.breakDown(uid))).toBe('not-found');
  });
});

describe('the Yarn', () => {
  it('writes only the keys its table lists', async () => {
    const table = new Map([...YARN_KINDS, ...YARN_COUNTED].map((k) => [k.kind, k.data]));
    for (const [kind, result] of [['scene', 'ok'], ['camp', 'rested'], ['scene', 'regroup'], ['tieup', 'ok'], ['trader', 'left'], ['cache', 'ok']] as const) {
      const id = await a.rpg.openRun({ kind, defId: 'x', origin: { free: true }, returnTo: '/' });
      await a.rpg.finishRun(id, { result, bundle: {}, ...(kind === 'trader' || kind === 'cache' ? {} : { yarn: { band: 'clean' } }) });
    }
    await a.rpg.grant({ xp: 4000, items: [itemSeed('fx-coat')] }, 'g');
    await a.rpg.gift(a.read.items({ ownerId: 'm-a' })[0]!.uid);
    await a.rpg.addHalf(await a.rpg.pledge({ key: 'c', kind: 'rc', myCost: {}, partnerCost: {}, bundle: { items: [itemSeed('fx-coat')] } })).catch(() => undefined);
    await a.rpg.nameStar('ch-fx', 'Button');
    await settle();
    const lines = docs<YarnDoc>('yarn');
    expect(lines.length).toBeGreaterThan(6);
    for (const { data: y } of lines) expect(table.get(y.kind), y.kind).toEqual(expect.arrayContaining(Object.keys(y.data)));
  });
});

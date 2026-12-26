// The engine on a fake Raft with two phones; the platform's own rewards service runs for real underneath.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRaft, type FakeRaft } from '../testing/fakeDocs';
import { boot, type App } from '../testing/phone';
import { cumulativeXp } from '../curve';
import type { GrantDoc, PairDoc } from '../types';

// Each test boots fresh phones, modules and all; on a busy machine that alone can take longer than the defaults allow.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

const M = 'test-module';
const GRANTS = 'meta-economy.grants';
const PAIRS = 'meta-economy.pairs';
let raft: FakeRaft;
let a: App;
let b: App;

async function start(options?: Parameters<typeof createFakeRaft>[0]): Promise<void> {
  raft = createFakeRaft(options);
  a = await boot(raft.phoneA);
  b = await boot(raft.phoneB);
}
/** Everything delivered, all background jobs done, on both phones. */
async function calm(): Promise<void> {
  await raft.settle();
  raft.advance(11_000);
  for (const app of [a, b]) if (app.phone.isOnline()) for (const job of ['settle', 'repair', 'levels', 'repair'] as const) await app.workers.run(job);
  await raft.settle();
}
const levels = (): number[] => raft.all<GrantDoc>(GRANTS).flatMap((d) => d.data.level ?? []).sort((x, y) => x - y);

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await start();
});

describe('grants', () => {
  it('pays once for one thing, and says so the second time', async () => {
    const first = await a.rewards.grant({ key: 'care.goal', moduleId: M, sourceId: 'g1' });
    expect(first).toMatchObject({ shells: 5, bondXp: 3, duplicate: false, resting: false });
    expect(await a.rewards.grant({ key: 'care.goal', moduleId: M, sourceId: 'g1' })).toMatchObject({ shells: 5, bondXp: 3, duplicate: true });
    await calm();
    expect(a.purse()).toMatchObject({ shells: 5, xp: 3 });
    expect(b.purse()).toMatchObject({ shells: 5, xp: 3 });
  });
  it('survives a double tap in one tick', async () => {
    await a.store.ready();
    const both = await Promise.all([1, 2].map(() => a.rewards.grant({ key: 'play.finish', moduleId: M, sourceId: 'm1' })));
    expect(both.map((r) => r.duplicate)).toEqual([false, true]);
    await calm();
    expect(a.purse().shells).toBe(5);
  });
  it('remembers after a restart', async () => {
    await a.rewards.grant({ key: 'play.finish', moduleId: M, sourceId: 'm1' });
    await raft.settle();
    a = await boot(raft.phoneA);
    expect((await a.rewards.grant({ key: 'play.finish', moduleId: M, sourceId: 'm1' })).duplicate).toBe(true);
    await calm();
    expect(a.purse().shells).toBe(5);
  });
  it('pays a one-off in full at the ceiling, and keeps it out of the counters', async () => {
    const day = a.ports.today();
    raft.write('meta-economy.tally', `memberA.${day}`, { s: 150 });
    expect(await a.rewards.grant({ key: 'care.goal', moduleId: M, sourceId: 'g' })).toMatchObject({ shells: 0, resting: true });
    expect(await a.rewards.grant({ key: 'milestone.keystone.3', moduleId: M, sourceId: 'k' })).toMatchObject({ shells: 100, resting: false });
    await calm();
    expect(raft.data('meta-economy.tally', `memberA.${day}`).s).toBe(150);
  });
  it('gives the same Shells whether or not the partner is around', async () => {
    const play = async (): Promise<number[]> => {
      const out: number[] = [];
      for (let i = 0; i < 9; i++) out.push((await a.rewards.grant({ key: 'play.finish', moduleId: M, sourceId: `m${i}` })).shells);
      return out;
    };
    for (let i = 0; i < 9; i++) await b.rewards.grant({ key: 'play.finish', moduleId: M, sourceId: `m${i}` });
    await raft.settle();
    const together = await play();
    await start();
    raft.advance(30 * 86_400_000);
    expect(await play()).toEqual(together);
  });
  it('treats old and new names of a key as one', async () => {
    await a.rewards.grant({ key: 'milestone.pairing', moduleId: 'meta-onboarding', sourceId: 'pairing' });
    await raft.settle();
    expect((await b.rewards.grant({ key: 'milestone.paired', moduleId: 'meta-onboarding', sourceId: 'pairing' })).duplicate).toBe(true);
    await calm();
    expect(a.purse().pearls).toBe(5);
  });
  it('refuses what is not allowed, loudly while developing', async () => {
    await expect(a.rewards.grant({ key: 'care.nope' as never, moduleId: M, sourceId: 'x' })).rejects.toThrow('unknown reward key');
    await expect(a.rewards.grant({ key: 'care.goal', moduleId: M, sourceId: '' })).rejects.toThrow('sourceId');
    await expect(a.rewards.grant({ key: 'care.goal', moduleId: M, sourceId: 'x', memberId: 'memberB' })).rejects.toThrow('only be granted to the member');
    await expect(a.rewards.grant({ key: 'milestone.bond.level', moduleId: M, sourceId: 'L9' })).rejects.toThrow('economy itself');
    expect(await a.rewards.grant({ key: 'milestone.raft-day', moduleId: 'meta-recap', sourceId: 'day7' })).toMatchObject({ pearls: 0, grantId: '' });
    await calm();
    expect(a.purse()).toMatchObject({ shells: 0, pearls: 0, xp: 0 });
  });
});

describe('without a connection', () => {
  it('(a) says yes at once and pays once after sync', async () => {
    await a.store.ready();
    a.offline();
    expect(await a.rewards.grant({ key: 'play.finish', moduleId: M, sourceId: 'm1' })).toMatchObject({ shells: 5, pending: true, duplicate: false });
    expect(await a.rewards.grant({ key: 'play.finish', moduleId: M, sourceId: 'm1' })).toMatchObject({ duplicate: true });
    expect(b.purse().shells).toBe(0);
    await a.online();
    await calm();
    expect(a.purse().shells).toBe(5);
    expect(b.purse().shells).toBe(5);
  });
  it('(b) keeps what both earned apart', async () => {
    await Promise.all([a.store.ready(), b.store.ready()]);
    a.offline();
    b.offline();
    for (let i = 0; i < 3; i++) await a.rewards.grant({ key: 'care.goal', moduleId: M, sourceId: `g${i}` });
    for (let i = 0; i < 2; i++) await b.rewards.grant({ key: 'play.finish', moduleId: M, sourceId: `m${i}` });
    await Promise.all([a.online(), b.online()]);
    await calm();
    expect(a.purse()).toMatchObject({ shells: 25, xp: 17 });
    expect(raft.data('meta-economy.tally', `raft.${a.ports.today()}`).x).toBe(17);
  });
  it('(c) settles one pair once when both halves land together', async () => {
    await Promise.all([a.store.ready(), b.store.ready()]);
    a.offline();
    b.offline();
    const req = { key: 'pair.play', pairId: 'run1', moduleId: M } as const;
    expect(await a.rewards.pairHalf(req)).toMatchObject({ pair: 'half' });
    expect(await b.rewards.pairHalf(req)).toMatchObject({ pair: 'half' });
    await Promise.all([a.online(), b.online()]);
    await calm();
    expect(a.purse()).toMatchObject({ pearls: 1, xp: 10 });
    expect(raft.all<PairDoc>(PAIRS)[0]!.data.settled).toMatchObject({ pearls: 1, applied: true });
    expect(raft.data('meta-economy.tally', `raft.${a.ports.today()}`)).toMatchObject({ p: 1, k_play: 1 });
  });
  it('(d) pays one level once when both phones notice it', async () => {
    await a.rewards.grant({ key: 'milestone.path.headline', moduleId: 'meta-seasons', sourceId: '1' });
    await a.rewards.grant({ key: 'milestone.path.headline', moduleId: 'meta-seasons', sourceId: '2' });
    await raft.settle();
    await Promise.all([a.workers.run('levels'), b.workers.run('levels')]);
    await calm();
    expect(levels()).toEqual([2]);
    expect(a.purse()).toMatchObject({ shells: 100, pearls: 5, xp: 80 });
  });
  it('(e) pays a one-off asked for on two phones once', async () => {
    await Promise.all([a.store.ready(), b.store.ready()]);
    a.offline();
    b.offline();
    const req = { key: 'milestone.set', moduleId: 'meta-collections', sourceId: 'tidepool' } as const;
    await a.rewards.grant(req);
    await b.rewards.grant(req);
    await Promise.all([a.online(), b.online()]);
    await calm();
    expect(a.purse().shells).toBe(120);
  });
  it('(f) repairs a grant whose app was closed before the purse heard of it', async () => {
    await a.store.ready();
    a.offline();
    await a.rewards.grant({ key: 'quest.scene', moduleId: M, sourceId: 's1' });
    a = await boot(raft.phoneA); // the service's own queue is gone with the old app; the record is not
    expect(a.purse().shells).toBe(0);
    raft.advance(11_000);
    await a.online();
    await calm();
    expect(a.purse()).toMatchObject({ shells: 10, xp: 10 });
    expect(b.purse().shells).toBe(10);
    expect(raft.all<GrantDoc>(GRANTS)[0]!.data.applied).toBe(true);
  });
});

describe('pairs', () => {
  const req = { key: 'pair.play', pairId: 'run1', moduleId: M } as const;
  it('pays when the second half arrives, and tells the first phone', async () => {
    const heard: unknown[] = [];
    const stop = a.workers.startWorkers();
    await raft.settle();
    a.rewards.on('pair', (e) => heard.push(e));
    expect(await a.rewards.pairHalf(req)).toMatchObject({ pair: 'half', pearls: 0 });
    await raft.settle();
    expect(await b.rewards.pairHalf(req)).toMatchObject({ pair: 'complete', pearls: 1, bondXp: 10, duplicate: false });
    await raft.settle();
    expect(heard).toEqual([expect.objectContaining({ key: 'pair.play', pairId: 'run1', live: true })]);
    expect(await a.rewards.pairHalf(req)).toMatchObject({ pair: 'complete', pearls: 1, duplicate: true });
    expect(a.purse().pearls).toBe(1);
    stop();
  });
  it('brings the news once on the phone that completes the pair', async () => {
    await a.rewards.pairHalf(req);
    await raft.settle();
    const stop = b.workers.startWorkers();
    await raft.settle();
    const late: unknown[] = [];
    b.bus.on('late', (e) => late.push(e));
    expect(await b.rewards.pairHalf(req)).toMatchObject({ pair: 'complete', pearls: 1, duplicate: false });
    await raft.settle();
    await raft.settle();
    expect(late).toEqual([]);
    stop();
  });
  it('settles on the later half, however long ago the first was', async () => {
    await a.rewards.pairHalf(req);
    raft.advance(20 * 86_400_000);
    const done = await b.rewards.pairHalf(req);
    expect(done).toMatchObject({ pair: 'complete', pearls: 1 });
    await calm();
    expect(raft.all<PairDoc>(PAIRS)[0]!.data.settled!.day).toBe(b.ports.today());
  });
  it('gives at most four Pearls a day; the fifth rests', async () => {
    const day = [['pair.day', 'd'], ['pair.pawhold', 'p'], ['pair.question', 'q'], ['pair.play', '1'], ['pair.play', '2']] as const;
    const got: { pearls: number; resting: boolean }[] = [];
    for (const [key, pairId] of day) {
      await a.rewards.pairHalf({ key, pairId, moduleId: M });
      await raft.settle();
      got.push(await b.rewards.pairHalf({ key, pairId, moduleId: M }));
      await raft.settle();
    }
    expect(got.map((r) => r.pearls)).toEqual([1, 1, 1, 1, 0]);
    expect(got[4]!.resting).toBe(true);
    await calm();
    expect(a.purse().pearls).toBe(4);
  });
  it('finishes a payout that was cut off after settling', async () => {
    await a.rewards.pairHalf(req);
    await raft.settle();
    const id = raft.all(PAIRS)[0]!.id;
    raft.write(PAIRS, id, { h_memberB: { at: raft.now(), day: b.ports.today(), device: 'x' }, settled: { at: raft.now(), day: b.ports.today(), pearls: 1, bondXp: 10, resting: false, by: 'memberB', device: 'x' } });
    await calm();
    expect(a.purse().pearls).toBe(1);
  });
  it('keeps a half while alone, and pays it once somebody joins', async () => {
    await start({ solo: true });
    expect(await a.rewards.pairHalf(req)).toMatchObject({ pair: 'half' });
    await calm();
    raft.join();
    await b.rewards.pairHalf(req);
    await calm();
    expect(a.purse().pearls).toBe(1);
  });
});

describe('levels and unlocks', () => {
  it('pays every level crossed at once, and pays the solo half for one person', async () => {
    raft.write('core.wallet', 'main', {});
    for (let i = 0; i < 5; i++) await a.rewards.grant({ key: 'milestone.path.headline', moduleId: 'meta-seasons', sourceId: `h${i}` });
    await a.rewards.grant({ key: 'milestone.path.finish', moduleId: 'meta-seasons', sourceId: 'f' });
    await calm();
    expect(a.purse().xp).toBe(260);
    expect(cumulativeXp(3)).toBe(180);
    expect(levels()).toEqual([2, 3]);
    expect(a.purse()).toMatchObject({ shells: 200, pearls: 3 + 10 });
    expect(b.workers.paidLevel()).toBe(3);
  });
  it('latches a rung for good and tells the features', async () => {
    await start({ createdAt: Date.parse('2026-12-20T12:00:00Z') });
    const heard: unknown[] = [];
    const stop = a.workers.startWorkers();
    a.rewards.on('unlock', (e) => heard.push(e));
    await vi.waitFor(() => expect(heard).toHaveLength(2));
    expect(heard).toEqual([{ id: 'pet.shop.shells-1', by: 'day' }, { id: 'pet.wardrobe', by: 'day' }]);
    expect(raft.data('meta-economy.unlocks', 'raft')['o_pet.wardrobe']).toMatchObject({ by: 'day' });
    stop();
  });
  it('gives the starter Shells once per person', async () => {
    await a.workers.run('starter');
    await a.rewards.grant({ key: 'milestone.starter', moduleId: 'meta-onboarding', sourceId: 'memberA' });
    await b.workers.run('starter');
    await calm();
    expect(a.purse().shells).toBe(300);
  });
});

describe('signing out', () => {
  it('leaves a pointer unsaved instead of failing', async () => {
    raft.phoneA.sdk.session.get = () => ({ status: 'signed-out', space: null, me: null, partner: null }) as never;
    await expect(a.store.markSeen({ level: 3 })).resolves.toBeUndefined();
  });
  it('stays calm when the write itself is refused', async () => {
    raft.phoneA.sdk.db.batch = () => Promise.reject(new Error('Not signed in'));
    await expect(a.store.markSeen({ level: 3 })).resolves.toBeUndefined();
  });
});

describe('the janitor', () => {
  it('clears old daily bookkeeping and nothing else', async () => {
    await a.rewards.grant({ key: 'care.goal', moduleId: M, sourceId: 'g' });
    await a.rewards.grant({ key: 'milestone.keystone.1', moduleId: M, sourceId: 'k' });
    for (const key of ['pair.play', 'pair.crate'] as const) {
      await a.rewards.pairHalf({ key, pairId: 'x', moduleId: M });
      await raft.settle();
      await b.rewards.pairHalf({ key, pairId: 'x', moduleId: M });
    }
    await a.rewards.pairHalf({ key: 'pair.day', pairId: 'open', moduleId: M });
    await calm();
    raft.advance(34 * 86_400_000);
    expect(await a.workers.sweep(true)).toBe(0);
    raft.advance(2 * 86_400_000);
    await a.workers.sweep(true);
    await raft.settle();
    expect(raft.all<GrantDoc>(GRANTS).map((d) => d.data.key)).toEqual(['milestone.keystone.1']);
    expect(raft.all<PairDoc>(PAIRS).map((d) => d.data.key).sort()).toEqual(['pair.crate', 'pair.day']);
    expect(raft.all('meta-economy.tally')).toEqual([]);
    expect(a.purse().shells).toBe(30);
  });
});

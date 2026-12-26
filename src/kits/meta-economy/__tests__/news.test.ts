// Who hears that a pair completed: once on every phone, whichever settles it and in whatever order the answers come.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRaft, type FakeRaft } from '../testing/fakeDocs';
import { boot, type App } from '../testing/phone';
import type { LateNews } from '../bus';
import type { PairDoc, SeenDoc, UnlocksDoc } from '../types';

vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

const PAIRS = 'meta-economy.pairs';
const req = { key: 'pair.play', pairId: 'run1', moduleId: 'test-module' } as const;
let raft: FakeRaft;
let stops: (() => void)[] = [];

async function open(phone: FakeRaft['phoneA']): Promise<{ app: App; pairs: string[]; late: LateNews[] }> {
  const app = await boot(phone);
  const pairs: string[] = [];
  const late: LateNews[] = [];
  app.rewards.on('pair', (e) => pairs.push(e.pairId));
  app.bus.on('late', (news) => late.push(...news));
  stops.push(app.workers.startWorkers());
  await raft.settle();
  await raft.settle();
  return { app, pairs, late };
}
const calm = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) {
    await raft.settle();
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  raft = createFakeRaft();
});
afterEach(() => {
  stops.forEach((stop) => stop());
  stops = [];
});

describe('a pair both phones settle at once', () => {
  const settledBy = (at: number, device = 'phone-b') => ({ settled: { at, day: '2026-12-25', pearls: 1, bondXp: 10, resting: false, by: 'memberB', device } });
  const half = () => ({ h_memberB: { at: raft.now(), day: '2026-12-25', device: 'phone-b' } });

  async function firstHalf() {
    const a = await open(raft.phoneA);
    raft.advance(5000);
    await a.app.rewards.pairHalf(req);
    await raft.settle();
    raft.advance(5000);
    return { ...a, id: raft.all<PairDoc>(PAIRS)[0]!.id };
  }

  it('is heard when the other phone settles it alone', async () => {
    const { id, pairs, late } = await firstHalf();
    raft.write(PAIRS, id, { ...half(), ...settledBy(raft.now()) }, 'memberB');
    await calm();
    expect(pairs).toEqual(['run1']);
    expect(late).toHaveLength(1);
  });
  it.each([-5, 0, 5])('is heard when the other phone wins the race, its clock %i ms apart', async (apart) => {
    const { id, pairs, late } = await firstHalf();
    raft.phoneA.beforeNextClaim(() => raft.write(PAIRS, id, settledBy(raft.now() + apart), 'memberB'));
    raft.write(PAIRS, id, half(), 'memberB');
    await calm();
    expect(raft.data<PairDoc>(PAIRS, id)!.settled!.device).toBe('phone-b');
    expect(pairs).toEqual(['run1']);
    expect(late).toHaveLength(1);
  });
  it('is heard when this phone settled it and the answer got lost', async () => {
    const { id, app, pairs, late } = await firstHalf();
    raft.phoneA.loseNextAnswer();
    raft.write(PAIRS, id, half(), 'memberB');
    await calm();
    expect(raft.data<PairDoc>(PAIRS, id)!.settled!.device).toBe(app.store.deviceId());
    expect(pairs).toEqual(['run1']);
    expect(late).toHaveLength(1);
  });
});

it('two pairs settled at the same moment by different phones are both heard on both', async () => {
  const a = await open(raft.phoneA);
  const b = await open(raft.phoneB);
  await a.app.rewards.pairHalf({ ...req, pairId: 'one' });
  await b.app.rewards.pairHalf({ ...req, pairId: 'two' });
  await raft.settle();
  raft.advance(1000);
  await Promise.all([a.app.rewards.pairHalf({ ...req, pairId: 'two' }), b.app.rewards.pairHalf({ ...req, pairId: 'one' })]);
  await calm();
  expect(a.pairs.sort()).toEqual(['one', 'two']);
  expect(b.pairs.sort()).toEqual(['one', 'two']);
});

it('is told once: a restart and a repeat bring nothing new, a pair from meanwhile does', async () => {
  const first = await open(raft.phoneA);
  const b = await boot(raft.phoneB);
  await first.app.rewards.pairHalf(req);
  await raft.settle();
  await b.rewards.pairHalf(req);
  await calm();
  expect(first.pairs).toEqual(['run1']);
  await first.app.rewards.pairHalf({ ...req, pairId: 'run2' });
  await raft.settle();
  stops.forEach((stop) => stop());
  stops = [];
  raft.advance(60_000);
  await b.rewards.pairHalf({ ...req, pairId: 'run2' });
  await calm();
  raft.advance(60_000);
  const second = await open(raft.phoneA);
  await calm();
  expect(second.pairs).toEqual(['run2']);
  expect(second.late).toEqual([expect.objectContaining({ backlog: true })]);
});

it('remembers only the last few minutes by name', async () => {
  const a = await open(raft.phoneA);
  const b = await boot(raft.phoneB);
  for (let i = 0; i < 3; i++) {
    await a.app.rewards.pairHalf({ ...req, pairId: `r${i}` });
    await raft.settle();
    await b.rewards.pairHalf({ ...req, pairId: `r${i}` });
    await calm();
    raft.advance(3_600_000);
  }
  expect(a.pairs).toEqual(['r0', 'r1', 'r2']);
  expect(Object.keys(raft.data<SeenDoc>('meta-economy.seen', 'memberA')!.told!)).toHaveLength(1);
});

it('waits with old news until it is known what was seen before', async () => {
  raft.write(PAIRS, 'pair.play.x', { key: 'pair.play', pairId: 'x', moduleId: 'm', h_memberA: { at: 1, day: 'd', device: 'd' }, h_memberB: { at: 1, day: 'd', device: 'd' },
    settled: { at: raft.now() + 1, day: 'd', pearls: 1, bondXp: 0, resting: false, by: 'memberB', device: 'p', applied: true } });
  const answer = raft.phoneA.sdk.db.refresh;
  raft.phoneA.sdk.db.refresh = async () => false;
  const a = await open(raft.phoneA);
  await calm();
  expect(a.app.store.knowsSeen()).toBe(false);
  expect(a.pairs).toEqual([]);
  expect(raft.all('meta-economy.seen')).toEqual([]); // and no pointer is written over the one that may exist
  raft.phoneA.sdk.db.refresh = answer;
  await a.app.workers.catchUp();
  await calm();
  expect(a.app.store.knowsSeen()).toBe(true);
  expect(a.pairs).toEqual(['x']);
});

describe('the feed line of an unlock', () => {
  const heard: string[] = [];
  const listen = (app: App): void => {
    heard.length = 0;
    app.ports.configureRewards({ feed: { post: async (p) => void heard.push(p.dedupeKey ?? '') } });
  };
  const latches = () => raft.data<UnlocksDoc>('meta-economy.unlocks', 'raft')!;

  it('is still written after the app was closed in between', async () => {
    raft.write('meta-economy.unlocks', 'raft', { 'o_pet.wardrobe': { at: raft.now(), by: 'day', tell: true }, 'o_pet.cove.dock': { at: raft.now(), by: 'day' } });
    const a = await boot(raft.phoneA);
    listen(a);
    await a.workers.run('unlocks');
    await a.workers.run('unlocks');
    await raft.settle();
    expect(heard).toEqual(['unlock:pet.wardrobe']);
    expect(latches()['o_pet.wardrobe']).toEqual({ at: raft.now(), by: 'day' });
  });
  it('does not speak of Pearls until somebody has joined', async () => {
    raft = createFakeRaft({ solo: true, createdAt: Date.parse('2026-12-17T12:00:00Z') });
    const a = await boot(raft.phoneA);
    listen(a);
    await a.workers.run('unlocks');
    await raft.settle();
    expect(heard).toContain('unlock:meta.tide-goal');
    expect(heard).not.toContain('unlock:pet.shop.pearl');
    raft.join();
    await a.workers.run('unlocks');
    expect(heard.filter((key) => key === 'unlock:pet.shop.pearl')).toHaveLength(1);
  });
});

import { describe, expect, it } from 'vitest';
import own from '../keepsakes';
import type { KeepsakesManifest, KeystoneState } from '../types';
import { keystone, mirror } from './fixtures';
import { FakeRaft, type Phone } from '../dev/fakeRaft';

const settle = async (...phones: Phone[]): Promise<void> => {
  for (let i = 0; i < 3; i++) for (const p of phones) await p.book.engine.run();
};
const stone = keystone({ tiers: [1, 2, 3], pace: 1 });
const only = (...keystones: KeepsakesManifest['keystones'] & object): KeepsakesManifest[] => [{ keystones }];
const state = (p: Phone, id: string): KeystoneState | undefined => p.view.get('meta-keepsakes.keystones')?.get(id)?.data as KeystoneState;
const open = (keystones: boolean, sets = keystones) => ({ sets, keystones, firstSeason: false });

describe('raising', () => {
  it('raises once from two phones and pays each partner once', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', only(stone)), raft.phone('bob', only(stone))];
    await settle(a, b);
    raft.clock += 1000;
    a.book.bumpStat('word-dive.plays');
    await Promise.all([a.book.engine.run(), b.book.engine.run()]);
    await settle(a, b);
    expect(Object.keys(state(b, stone.id)!.at!)).toEqual(['1']);
    expect([raft.shells('ann'), raft.shells('bob')]).toEqual([25, 25]);
    expect([...raft.feed.keys()]).toEqual([`meta-keepsakes:ks:${stone.id}:t1`]);
  });
  it('writes every tier of a jump and never lowers one', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', only(stone)), raft.phone('bob', only(stone))];
    b.goOffline();
    b.book.bumpStat('word-dive.plays');
    await settle(b);
    a.book.bumpStat('word-dive.plays', 2);
    await settle(a);
    expect(Object.keys(state(a, stone.id)!.at!)).toEqual(['1', '2']);
    b.goOnline();
    await settle(a, b);
    expect(Object.keys(state(a, stone.id)!.at!)).toEqual(['1', '2', '3']);
    expect([raft.shells('ann'), raft.shells('bob')]).toEqual([175, 175]);
  });
  it('pays a partner who was away, once, and only once across their devices', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', only(stone));
    a.book.bumpStat('word-dive.plays');
    await settle(a);
    const [b1, b2] = [raft.phone('bob', only(stone)), raft.phone('bob', only(stone))];
    await Promise.all([b1.book.engine.run(), b2.book.engine.run()]);
    await settle(b1, b2, a);
    expect([raft.shells('ann'), raft.shells('bob')]).toEqual([25, 25]);
  });
  it('keeps a personal Keystone private, and pays only its owner', async () => {
    const mine = keystone({ id: 'word-dive.own', scope: 'member', tiers: [1, 2, 3], pace: 1 });
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', only(mine)), raft.phone('bob', only(mine))];
    a.book.bumpStat('word-dive.plays');
    await settle(a, b);
    expect(state(a, `${mine.id}__ann`)?.at).toBeDefined();
    expect(state(b, `${mine.id}__ann`)).toBeUndefined();
    expect([raft.shells('ann'), raft.shells('bob'), raft.feed.size]).toEqual([25, 0, 0]);
    await a.book.keepsakes.showPartner(mine.id);
    await a.book.keepsakes.showPartner(mine.id);
    expect([...raft.feed.values()]).toEqual([expect.objectContaining({ actor: 'me', by: 'ann' })]);
  });
  it('keeps the stones of a definition that is gone', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', only(stone));
    a.book.bumpStat('word-dive.plays');
    await settle(a);
    const later = raft.phone('bob', []);
    await settle(later);
    expect(later.book.core.world()!.states).toEqual([expect.objectContaining({ id: stone.id, state: expect.objectContaining({ title: 'Deep Divers' }) })]);
    expect(later.book.viewOf('meta.raft-tiers', 'raft')).toBe(1);
    expect(raft.shells('bob')).toBe(25);
  });
});

describe('Pearls', () => {
  it('pays two for the Moonstone of something that takes both, once', async () => {
    const pair = mirror({ tiers: [1, 2, 1], pace: 1 });
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', only(pair)), raft.phone('bob', only(pair))];
    a.book.bumpStat('word-dive.called');
    b.book.bumpStat('word-dive.answered');
    await settle(a, b);
    expect(raft.pearls()).toBe(0);
    b.book.bumpStat('word-dive.called');
    a.book.bumpStat('word-dive.answered');
    await Promise.all([a.book.engine.run(), b.book.engine.run()]);
    await settle(a, b);
    expect(raft.pearls()).toBe(2);
    expect(state(a, pair.id)?.pearl).toBeDefined();
    expect(a.book.engine.waiting(a.book.core.world()!).map((w) => [w.k, w.pearls])).toEqual([['1', 0], ['2', 0], ['3', 2]]);
  });
  it('pays none for an ordinary Moonstone', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', only(stone));
    a.book.bumpStat('word-dive.plays', 3);
    await settle(a);
    expect([raft.pearls(), raft.shells('ann')]).toEqual([0, 175]);
  });
});

describe('the reveal', () => {
  it('stores quietly first, then settles everything with one line in the feed', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', only(stone), { open: open(false) }), raft.phone('bob', only(stone), { open: open(false) })];
    a.book.bumpStat('word-dive.plays', 2);
    await settle(a, b);
    expect(Object.keys(state(a, stone.id)!.at!)).toHaveLength(2);
    expect([raft.grants.size, raft.feed.size, a.book.engine.waiting(a.book.core.world()!).length]).toEqual([0, 0, 0]);
    for (const p of [a, b]) p.ambient({ open: open(true) });
    await settle(a, b);
    expect([raft.shells('ann'), raft.shells('bob')]).toEqual([75, 75]);
    expect([...raft.feed.keys()]).toEqual(['meta-keepsakes:ks:reveal']);
    expect(a.book.core.world()!.seen).toMatchObject({ revealCount: 2, revealShells: 75 });
    expect(a.book.engine.waiting(a.book.core.world()!)).toHaveLength(2);
    a.book.engine.markSeen(a.book.engine.waiting(a.book.core.world()!));
    expect(a.book.engine.waiting(a.book.core.world()!)).toEqual([]);
    expect(b.book.engine.waiting(b.book.core.world()!)).toHaveLength(2);
  });
  it('does nothing until it knows what is open', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', [own], { ready: false });
    a.book.bumpStat('word-dive.plays', 25);
    await settle(a);
    expect(state(a, 'meta-keepsakes.play-on')).toBeUndefined();
    expect([raft.grants.size, raft.feed.size]).toEqual([0, 0]);
    a.ambient({ ready: true });
    await settle(a);
    expect(state(a, 'meta-keepsakes.play-on')?.at).toBeDefined();
  });
  it('tells the feed about a stone that was only noticed at the next start', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', only(stone));
    await settle(a);
    a.book.bumpStat('word-dive.plays'); // and the app was closed at once
    const later = raft.phone('ann', only(stone), { ready: false, open: open(false) });
    await settle(later);
    later.ambient({ ready: true, open: open(true) });
    await settle(later);
    expect(raft.shells('ann')).toBe(25);
    expect([...raft.feed.keys()]).toEqual([`meta-keepsakes:ks:${stone.id}:t1`]);
  });
  it('gives a stone its own line once the chapter is open for the partner', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', only(stone));
    a.book.bumpStat('word-dive.plays');
    await settle(a);
    a.goOffline();
    const b = raft.phone('bob', only(stone));
    b.book.bumpStat('word-dive.plays');
    await settle(b);
    expect([...raft.feed.keys()]).toContain(`meta-keepsakes:ks:${stone.id}:t2`);
  });
  it('counts shared stones and my own apart', async () => {
    const mine = keystone({ id: 'word-dive.own', scope: 'member', tiers: [1, 2, 3], pace: 1 });
    const raft = new FakeRaft();
    const [a, b] = ['ann', 'bob'].map((id) => raft.phone(id, only(stone, mine))) as [Phone, Phone];
    a.book.bumpStat('word-dive.plays', 2);
    await settle(a, b);
    expect(a.book.core.world()!.seen).toMatchObject({ revealCount: 2, revealOwn: 2, revealShells: 150 });
    expect(b.book.core.world()!.seen).toMatchObject({ revealCount: 2, revealOwn: 0, revealShells: 75 });
  });
});

describe('finds that come with stones', () => {
  const dev = keystone({ id: 'word-dive.dev', tiers: [1, 2, 3], pace: 1 });
  const book: KeepsakesManifest[] = [{ sets: own.sets, keystones: [dev, keystone({ id: 'word-dive.me', scope: 'member', tiers: [2], pace: 1 })] }];
  it('washes up one half for each partner, on their own side, and a treasure for a personal stone', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', book), raft.phone('bob', book)];
    a.book.bumpStat('word-dive.plays');
    await settle(a, b);
    const world = a.book.core.world()!;
    const twins = world.setView(own.sets[0]!);
    expect(twins.pool).toHaveLength(2);
    expect(a.book.engine.waiting(world)).toEqual([expect.objectContaining({ k: '1', find: 'pool', shells: 25 })]);
    a.book.bumpStat('word-dive.plays');
    await settle(a, b);
    expect(a.book.core.world()!.setView(own.sets[0]!).pool).toHaveLength(4);
    expect(a.book.core.world()!.setView(own.sets[3]!).have).toHaveLength(1);
  });
  it('records the step without a find when nothing is findable', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', only(stone));
    a.book.bumpStat('word-dive.plays');
    await settle(a);
    expect(state(a, stone.id)?.drawn).toEqual({ ann: { '1': true } });
    expect(raft.shells('ann')).toBe(25);
  });
});

describe('a year of the whole catalog', () => {
  it('converges on two phones without reporting anything', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', [own]), raft.phone('bob', [own])];
    for (let week = 0; week < 10; week++) {
      raft.clock += 7 * 86_400_000;
      a.book.bumpStat('word-dive.plays', 6);
      b.book.bumpStat('arcade-hop.plays', 5);
      a.book.bumpStat('word-dive.wins', 1, { for: week % 2 ? 'ann' : 'bob' });
      b.book.bumpStat('word-dive.together', 3, { for: 'raft' });
      for (const p of [a, b]) p.ambient({ togetherDays: (week + 1) * 4, bondLevel: week + 1 });
      await settle(a, b);
      for (const set of own.sets.slice(0, 3)) {
        for (const item of set.items.filter((i) => i.half === 'left')) {
          await a.book.keepsakes.trade(item.id, item.id.replace(/-l$/, '-r'));
        }
      }
      await settle(b, a);
    }
    expect([...a.reports, ...b.reports]).toEqual([]);
    expect(JSON.stringify(a.book.readStat('meta.raft-tiers'))).toBe(JSON.stringify(b.book.readStat('meta.raft-tiers')));
    expect(a.book.viewOf('meta.raft-tiers', 'raft')).toBeGreaterThan(10);
    expect(a.book.viewOf('meta.pairs-joined', 'raft')).toBeGreaterThan(3);
    expect(raft.shells('ann')).toBeGreaterThan(300);
    expect([...a.view.get('meta-keepsakes.cards')!.keys()]).toContain('together-days.25');
  });
});

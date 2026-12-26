import { describe, expect, it } from 'vitest';
import {
  canJoin, drawIdFor, findable, isOpenHalf, joinablePairs, lostDraws, pickMissing, sameDayFinds, setView, sideOf, winnerOf,
  type SetContext,
} from '../sets';
import type { LogbookNews } from '../engine';
import type { Draw, ItemState } from '../types';
import { halfSet, wholeSet } from './fixtures';
import { DAY, FakeRaft, T0 } from '../dev/fakeRaft';

const both = ['ann', 'bob'];
const ctx = (me: string, items: Record<string, ItemState>, over: Partial<SetContext> = {}): SetContext => ({
  me, members: both, now: T0, items: (id) => items[id], set: undefined, ...over,
});
const drawn = (by: string, at: number, over: Partial<ItemState> = {}): ItemState => ({
  draws: { [`${by}${at}`]: { by, at, via: 'find' } satisfies Draw }, ...over,
});

describe('sides', () => {
  it('gives the partners different sides, and not always the same ones', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `m.set-${i}`);
    for (const id of ids) expect(sideOf(id, 'ann', both)).not.toBe(sideOf(id, 'bob', both));
    expect(new Set(ids.map((id) => sideOf(id, 'ann', both))).size).toBe(2);
    // The order in which they joined does not matter.
    for (const id of ids) expect(sideOf(id, 'ann', ['bob', 'ann'])).toBe(sideOf(id, 'ann', both));
  });
});

describe('duplicate protection', () => {
  const set = wholeSet(8);
  it('lets the partners work from opposite ends', () => {
    const [a, b] = both.map((me) => pickMissing(set, findable(set, ctx(me, {})), ctx(me, {}), 'raft1'));
    expect(a!.id).not.toBe(b!.id);
    const last = [set.items[3]!];
    expect(both.map((me) => pickMissing(set, last, ctx(me, {}), 'raft1')!.id)).toEqual([last[0]!.id, last[0]!.id]);
  });
  it('gives eight different items in eight draws and a spare after that', async () => {
    for (const order of ['aaaaaaaa', 'abababab', 'bbbaabbb']) {
      const raft = new FakeRaft();
      const phones = { a: raft.phone('ann', [{ sets: [set] }]), b: raft.phone('bob', [{ sets: [set] }]) };
      const got: string[] = [];
      for (const who of order) {
        const r = await phones[who as 'a' | 'b'].book.keepsakes.collect(set.id);
        expect(r.isNew).toBe(true);
        expect(r.setComplete).toBe(got.length === 7);
        got.push(r.item.id);
      }
      expect(new Set(got).size).toBe(8);
      const spare = await phones.a.book.keepsakes.collect(set.id);
      expect(spare).toMatchObject({ isNew: false, repeat: false, shellsInstead: 10 });
      expect(raft.shells('ann')).toBe(10);
      expect(phones.a.book.keepsakes.canFind(set.id)).toBe(false);
    }
  });
  it('gives the same find for the same seed, written once', async () => {
    const raft = new FakeRaft();
    const [a, second] = [raft.phone('ann', [{ sets: [set] }]), raft.phone('ann', [{ sets: [set] }])];
    const first = await a.book.keepsakes.collect(set.id, { seed: 'trip-7' });
    expect(first).toMatchObject({ isNew: true, repeat: false, drawId: drawIdFor(set.id, 'trip-7') });
    const { writes } = second;
    const again = await second.book.keepsakes.collect(set.id, { seed: 'trip-7' });
    expect(again).toMatchObject({ isNew: true, repeat: true, item: { id: first.item.id } });
    expect(second.writes).toBe(writes);
  });
  it('pays a seeded spare once', async () => {
    const raft = new FakeRaft();
    const a = raft.phone('ann', [{ sets: [set] }]);
    for (let i = 0; i < 8; i++) await a.book.keepsakes.collect(set.id);
    const one = await a.book.keepsakes.collect(set.id, { seed: 'x' });
    const two = await a.book.keepsakes.collect(set.id, { seed: 'x' });
    expect([one.repeat, two.repeat, one.item.id === two.item.id, two.shellsInstead]).toEqual([false, true, true, 10]);
    expect(raft.shells('ann')).toBe(10);
  });
  it('rejects a set nobody defined', async () => {
    await expect(new FakeRaft().phone('ann', []).book.keepsakes.collect('no.set')).rejects.toThrow('no.set');
  });
});

describe('open halves', () => {
  const set = halfSet(4);
  const mySide = sideOf(set.id, 'ann', both);
  const mine = set.items.filter((i) => i.half === mySide);
  const theirs = set.items.filter((i) => i.half !== mySide);

  it('keeps each partner to their own side', () => {
    expect(findable(set, ctx('ann', {})).map((i) => i.id)).toEqual(mine.map((i) => i.id));
    expect(findable(set, ctx('bob', {})).map((i) => i.id)).toEqual(theirs.map((i) => i.id));
  });
  it('opens the other side after seven quiet days, and closes it with one find', () => {
    const all = Object.fromEntries(mine.map((i) => [i.id, drawn('ann', T0)]));
    const at = (days: number, items = all) => ctx('ann', items, { now: T0 + days * DAY, set: { startedAt: T0 } });
    expect(findable(set, at(6.9))).toEqual([]);
    expect(findable(set, at(7))).toHaveLength(4);
    expect(isOpenHalf(set, theirs[0]!, at(7))).toBe(true);
    const back = { ...all, [theirs[0]!.id]: drawn('bob', T0 + 7 * DAY) };
    expect(findable(set, at(7.5, back))).toEqual([]);
    expect(findable(set, at(14, back))).toHaveLength(3);
  });
  it('has nothing open before the first find', () => {
    expect(setView(set, ctx('ann', {}, { now: T0 + 99 * DAY })).open).toEqual([]);
  });
  it('lets one member alone find both sides', () => {
    expect(findable(set, ctx('ann', {}, { members: ['ann'] }))).toHaveLength(8);
  });
});

describe('one shell, two paws', () => {
  const state: ItemState = {
    draws: { z1: { by: 'bob', at: 5, via: 'find' }, a9: { by: 'ann', at: 5, via: 'find' }, a1: { by: 'ann', at: 9, via: 'find' } },
  };
  it('has one winner on both phones', () => {
    expect(winnerOf(state)).toMatchObject({ drawId: 'a9', draw: { by: 'ann' } });
    expect(lostDraws(state, 'bob').map((d) => d.drawId)).toEqual(['z1']);
    expect(lostDraws({ ...state, comp: { z1: true } }, 'bob')).toEqual([]);
  });
  it('settles two offline finds of the last item', async () => {
    const set = wholeSet(6);
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', [{ sets: [set] }]), raft.phone('bob', [{ sets: [set] }])];
    for (let i = 0; i < 5; i++) await a.book.keepsakes.collect(set.id);
    a.goOffline();
    b.goOffline();
    const ra = await a.book.keepsakes.collect(set.id);
    raft.clock += 1000;
    const rb = await b.book.keepsakes.collect(set.id);
    expect(ra.item.id).toBe(rb.item.id);
    a.goOnline();
    b.goOnline();
    const told: number[] = [];
    b.book.engine.onNews((news) => {
      if (news.kind === 'collision') told.push(news.shells);
    });
    for (const p of [a, b, b, a]) await p.book.engine.run();
    expect(told).toEqual([10]);
    expect(raft.grants.has(`meta-keepsakes:spare:${rb.drawId}:bob`)).toBe(true);
    expect([...raft.grants.keys()].filter((k) => k.includes(':spare:'))).toHaveLength(1);
    expect(a.book.readStat('meta.items-found').m).toEqual({ ann: 6 });
  });
});

describe('joining', () => {
  const set = halfSet(3);
  const [l, r] = [set.items[0]!, set.items[1]!];
  it('needs two found, unplaced halves of one pair', () => {
    const items: Record<string, ItemState> = { [l.id]: drawn('ann', T0) };
    expect(canJoin(set, l, r, (id) => items[id])).toBe(false);
    items[r.id] = drawn('bob', T0);
    expect(canJoin(set, l, r, (id) => items[id])).toBe(true);
    expect(canJoin(set, l, l, (id) => items[id])).toBe(false);
    expect(joinablePairs(set, (id) => items[id])).toEqual([[l, r]]);
    items[l.id] = { ...items[l.id]!, placed: { by: 'ann', at: T0 } };
    expect(canJoin(set, l, r, (id) => items[id])).toBe(false);
  });
  it('completes the set with the last join and pays each partner once', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', [{ sets: [set] }]), raft.phone('bob', [{ sets: [set] }])];
    for (let i = 0; i < 3; i++) {
      await a.book.keepsakes.collect(set.id);
      await b.book.keepsakes.collect(set.id);
    }
    expect(a.notices.length + b.notices.length).toBeGreaterThan(0);
    expect(a.book.core.world()!.setView(set)).toMatchObject({ have: [], complete: false });
    expect(a.book.core.world()!.setView(set).pool).toHaveLength(6);
    expect(await b.book.keepsakes.trade(l.id, r.id)).toBe(true);
    expect(await b.book.keepsakes.trade(l.id, r.id)).toBe(false);
    expect(await a.book.keepsakes.trade(l.id, set.items[3]!.id)).toBe(false);
    expect(await a.book.keepsakes.trade(set.items[2]!.id, set.items[3]!.id)).toBe(true);
    expect(await b.book.keepsakes.trade(set.items[5]!.id, set.items[4]!.id)).toBe(true);
    const told: LogbookNews[] = [];
    a.book.engine.onNews((news) => told.push(news));
    for (const p of [a, b, a, b]) await p.book.engine.run();
    expect(told).toEqual([{ kind: 'shelves', sets: [expect.objectContaining({ id: set.id })], shells: 60 }]);
    expect(a.book.core.world()!.setView(set)).toMatchObject({ complete: true });
    expect([raft.shells('ann'), raft.shells('bob')]).toEqual([60, 60]);
    expect([...raft.feed.keys()]).toEqual(['meta-keepsakes:join:2027-01-04', `meta-keepsakes:set:${set.id}`]);
    expect(b.resolved).toHaveLength(2);
  });
});

describe('the market', () => {
  const set = halfSet(3);
  it('sells an open half, refuses the rest, and takes it back', async () => {
    const raft = new FakeRaft(['ann']);
    const a = raft.phone('ann', [{ sets: [set] }]);
    const other = set.items.find((i) => i.half !== sideOf(set.id, 'ann', ['ann']))!;
    const own = set.items.find((i) => i.half === sideOf(set.id, 'ann', ['ann']))!;
    expect(await a.book.keepsakes.buyHalf(other.id)).toEqual({ ok: false, reason: 'not-open' });
    a.book.sets.drawNew(set, 'd1');
    const open = a.book.core.world()!.setView(set).open;
    expect(open.length).toBeGreaterThan(1);
    expect(await a.book.keepsakes.buyHalf(own.id)).toMatchObject({ ok: false });
    a.purse = 5;
    expect(await a.book.keepsakes.buyHalf(open[0]!)).toEqual({ ok: false, reason: 'insufficient' });
    a.purse = 100;
    a.goOffline();
    expect(await a.book.keepsakes.buyHalf(open[0]!)).toEqual({ ok: false, reason: 'offline' });
    a.goOnline();
    const bought = await a.book.keepsakes.buyHalf(open[0]!);
    expect(bought).toMatchObject({ ok: true });
    expect(a.purse).toBe(80);
    expect(await a.book.keepsakes.buyHalf(open[0]!)).toEqual({ ok: false, reason: 'already-found' });
    if (!bought.ok) throw new Error('unreachable');
    a.goOffline();
    await expect(a.book.sets.undoBuy(open[0]!, bought.ledgerId!)).rejects.toThrow('offline');
    expect(a.purse).toBe(80);
    expect(a.book.core.world()!.setView(set).open).not.toContain(open[0]);
    a.goOnline();
    expect(await a.book.sets.undoBuy(open[0]!, bought.ledgerId!)).toBe(true);
    expect(await a.book.sets.undoBuy(open[0]!, bought.ledgerId!)).toBe(false);
    expect(a.purse).toBe(100);
    expect(a.book.core.world()!.setView(set).open).toContain(open[0]);
  });
  it('takes the notice about a pair back with the half', async () => {
    const raft = new FakeRaft();
    const [a, b] = [raft.phone('ann', [{ sets: [set] }]), raft.phone('bob', [{ sets: [set] }])];
    await a.book.keepsakes.collect(set.id, { seed: 'x' });
    raft.clock += 8 * DAY;
    const found = a.book.core.world()!.setView(set).pool[0]!;
    const twin = found.endsWith('-l') ? found.replace(/-l$/, '-r') : found.replace(/-r$/, '-l');
    const bought = await a.book.keepsakes.buyHalf(twin);
    if (!bought.ok) throw new Error('unreachable');
    expect([a.notices.length, a.resolved]).toEqual([1, []]);
    expect(await a.book.sets.undoBuy(twin, bought.ledgerId!)).toBe(true);
    expect(a.resolved).toEqual([a.notices[0]!.tag]);
    expect(b.book.core.world()!.setView(set).pool).toEqual([found]);
  });
  it('gives the price back once when the same half was already found elsewhere, also after an undo', async () => {
    const raft = new FakeRaft(['ann']);
    const a = raft.phone('ann', [{ sets: [set] }]);
    a.book.sets.drawNew(set, 'd1');
    const half = a.book.core.world()!.setView(set).open[0]!;
    const bought = await a.book.keepsakes.buyHalf(half);
    if (!bought.ok) throw new Error('unreachable');
    expect(a.purse).toBe(980);
    // An earlier find of the same half arrives late, from a phone that was at sea.
    const merged = raft.tables.get('meta-keepsakes.items')!.get(half)!;
    (merged.data as ItemState).draws!.early = { by: 'bob', at: T0 - DAY, via: 'find' };
    a.goOnline();
    expect(await a.book.sets.settleCollisions()).toEqual([20]);
    expect(a.purse).toBe(1000);
    expect(await a.book.sets.undoBuy(half, bought.ledgerId!)).toBe(false);
    expect(await a.book.sets.settleCollisions()).toEqual([]);
    expect(a.purse).toBe(1000);
  });
});

describe('the same tide', () => {
  it('notices two members finding pieces of one set on one day', () => {
    const set = wholeSet(6);
    const day = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
    const items: Record<string, ItemState> = { [set.items[0]!.id]: drawn('ann', T0), [set.items[1]!.id]: drawn('bob', T0 + 2 * DAY) };
    expect(sameDayFinds(set, (id) => items[id], day)).toBe(false);
    items[set.items[2]!.id] = drawn('bob', T0 + 1000);
    expect(sameDayFinds(set, (id) => items[id], day)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import type { PlanDoc } from '../types';
import { cratePool, pickCrate, type PoolItem } from './crates';
import { entryGap, flags } from './flags';
import { BUCKET_MS, otterSpots, timeOfDay, type WhereState } from './otters';
import { MAX_PLANS, autoName, cleanPlanName, planApply, snapshot } from './plans';
import { ME, NOOKS, T0, YOU, den, type Fake } from './testkit';

const NOW = T0 + 1000;
const plan = (over: Partial<PlanDoc>): PlanDoc => ({ room: 'commons', name: 'Lantern night', savedBy: ME, savedAt: T0, pieces: [], ...over });
const floor = (id: string, x: number, more: Partial<Fake> = {}): Fake => ({ id, at: 'commons', spot: { x, depth: 0 }, ...more });

describe('putting a plan up', () => {
  it('does nothing to a room that already looks like it', () => {
    const state = den([floor('a', 3), floor('b', 6)]);
    const r = planApply(plan({ pieces: snapshot(state, 'commons') }), state, ME, NOW, 'batch');
    expect(r).toMatchObject({ auto: null, writes: [], moved: 0, tucked: 0, busy: 0, gone: 0 });
  });
  it('moves, tucks, skips and saves the room first', () => {
    const state = den([
      floor('a', 3, { rev: 4 }), floor('extra', 9, { owner: YOU, rev: 2 }),
      { id: 'busy', owner: 'raft', at: 'east', spot: { x: 0, depth: 0 } }, { id: 'fresh', owner: 'raft' },
    ]);
    const pieces = (['a', 'busy', 'fresh', 'lost'] as const).map((id, i) => ({ zone: 'floor' as const, x: 5 + i, depth: 0 as const, ownedId: id, itemId: `item-${id}` }));
    const r = planApply(plan({ pieces }), state, ME, NOW, 'b1');
    expect(r).toMatchObject({ moved: 2, tucked: 1, busy: 1, gone: 1 });
    expect(r.writes.map((w) => [w.id, w.ifRev, w.next.room, w.next.moved.kind, w.next.moved.batch])).toEqual([
      ['a', 4, 'commons', 'layout', 'b1'], ['fresh', 0, 'commons', 'layout', 'b1'], ['extra', 2, 'chest', 'layout', 'b1'],
    ]);
    expect(r.writes[0]!.next).toMatchObject({ x: 5, prev: { x: 3 } });
    expect(r.writes[0]!.next).not.toHaveProperty('arrived');
    expect(r.writes[1]!.next.arrived).toEqual({ by: ME, at: NOW });
    expect(r.auto).toMatchObject({ auto: true, name: 'Lantern night', room: 'commons', savedBy: ME });
    expect(r.auto!.pieces.map((p) => p.ownedId)).toEqual(['a', 'extra']);
  });
  it('sorts what leaves a nook by owner', () => {
    const state = den([{ id: 'mine', at: 'west', spot: { x: 0, depth: 0 } }, { id: 'ours', owner: 'raft', at: 'west', spot: { x: 2, depth: 0 } }]);
    const r = planApply(plan({ room: 'nook', nookOf: ME }), state, ME, NOW, 'b');
    expect(r.writes.map((w) => w.next.room)).toEqual(['stowed', 'chest']);
  });
  it('swaps two pieces in one go', () => {
    const state = den([floor('a', 3), floor('b', 6)]);
    const swapped = snapshot(state, 'commons').map((p) => ({ ...p, x: p.ownedId === 'a' ? 6 : 3 }));
    expect(planApply(plan({ pieces: swapped }), state, ME, NOW, 'b')).toMatchObject({ moved: 2, tucked: 0 });
  });
  it('restores the room from the automatic plan', () => {
    const before = den([floor('a', 3), floor('b', 6)]);
    const { auto } = planApply(plan({}), before, ME, NOW, 'b');
    const after = den([{ id: 'a', at: 'chest' }, { id: 'b', at: 'chest' }]);
    const back = planApply(auto!, after, YOU, NOW, 'c');
    expect(back.writes.map((w) => [w.id, w.next.x])).toEqual([['a', 3], ['b', 6]]);
    expect(autoName(auto!)).toBe('last change');
  });
  it('stays under the platform’s batch limit with a full commons', () => {
    const chest = Array.from({ length: 18 }, (_, i): Fake => ({ id: `n${i}`, at: 'chest' }));
    const lane = Array.from({ length: 18 }, (_, i): Fake => floor(`o${i}`, 3 + (i % 9), { spot: { x: 3 + (i % 9), depth: i < 9 ? 0 : 1 } }));
    const pieces = chest.map((c, i) => ({ zone: 'floor' as const, x: 3 + (i % 9), depth: (i < 9 ? 0 : 1) as 0 | 1, ownedId: c.id, itemId: 'i' }));
    expect(planApply(plan({ pieces }), den([...chest, ...lane]), ME, NOW, 'b').writes.length + 1).toBeLessThan(100);
  });
  it('never applies somebody else’s nook', () => {
    expect(planApply(plan({ room: 'nook', nookOf: YOU }), den([]), ME, NOW, 'b').writes).toEqual([]);
  });
  it('tidies names', () => {
    expect(cleanPlanName('  Storm   shelter ')).toBe('Storm shelter');
    expect(cleanPlanName('x'.repeat(40))).toHaveLength(24);
    expect(MAX_PLANS).toBe(6);
  });
});

describe('where the otters are', () => {
  const spots = (now: number, where: Record<string, WhereState | undefined> = {}, fakes: Fake[] = []) => otterSpots({ now, spaceId: 'space', state: den(fakes), where });
  const buckets = Array.from({ length: 400 }, (_, i) => T0 + i * BUCKET_MS);
  it('is the same for the same ten minutes', () => {
    const start = Math.floor(T0 / BUCKET_MS) * BUCKET_MS;
    expect(spots(start)).toEqual(spots(start + BUCKET_MS - 1));
  });
  it('leaves a voyager out and naps everyone who is resting, all alike', () => {
    expect(spots(T0, { [ME]: 'voyage' }).map((s) => s.memberId)).toEqual([YOU]);
    const naps = (['resting', 'asleep', 'sheltering'] as const).map((w) => spots(T0, { [ME]: w })[0]);
    expect(naps[0]).toMatchObject({ room: 'west', pose: 'nap-blanket' });
    expect(naps[1]).toEqual(naps[0]);
    expect(naps[2]).toEqual(naps[0]);
  });
  it('sits them side by side when both are in the commons', () => {
    const both = buckets.map((t) => spots(t)).filter((s) => s.every((o) => o.room === 'commons'));
    expect(both.length).toBeGreaterThan(5);
    for (const [a, b] of both) {
      expect(b!.x - a!.x).toBe(2);
      expect([a!.pose, b!.pose, a!.facing, b!.facing]).toEqual(['sit', 'sit', 'right', 'left']);
    }
  });
  it('stays inside the room and out from behind the furniture', () => {
    const front: Fake[] = [{ id: 'f', w: 3, at: 'west', spot: { x: 0, depth: 1 } }];
    for (const t of buckets) {
      for (const s of spots(t, {}, front)) {
        if (s.room === 'commons') { expect(s.x).toBeGreaterThanOrEqual(3); expect(s.x).toBeLessThanOrEqual(10); }
        else { expect(s.x).toBeGreaterThanOrEqual(s.room === 'west' ? 3 : 0); expect(s.x).toBeLessThanOrEqual(4); }
      }
    }
  });
  it('spends about a third of its time in the commons', () => {
    const share = buckets.flatMap((t) => spots(t)).filter((s) => s.room === 'commons').length / (buckets.length * 2);
    expect(share).toBeGreaterThan(0.24);
    expect(share).toBeLessThan(0.43);
  });
  it('manages with one otter', () => {
    expect(otterSpots({ now: T0, spaceId: 's', state: den([], { nooks: [NOOKS[0], null] }), where: {} })).toHaveLength(1);
  });
  it('names the time of day', () => {
    expect([4, 5, 7, 8, 16, 17, 19, 20].map(timeOfDay)).toEqual(['night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night']);
  });
});

describe('crates', () => {
  const item = (id: string, zone: PoolItem['zone'], starter = true, price = 10): PoolItem => ({ id, zone, starter, price });
  const pool = [item('f1', 'floor'), item('f2', 'floor'), item('w1', 'wall'), item('w2', 'wall'), item('r1', 'rug')];
  it('packs one of each wanted zone, the same every time', () => {
    const ids = pickCrate(pool, 'crate:me', ['floor', 'wall', 'rug']);
    expect(ids).toHaveLength(3);
    expect(ids[0]).toMatch(/^f/);
    expect(ids[1]).toMatch(/^w/);
    expect(ids[2]).toBe('r1');
    expect(pickCrate(pool, 'crate:me', ['floor', 'wall', 'rug'])).toEqual(ids);
  });
  it('fills a missing zone from the rest and never repeats', () => {
    const ids = pickCrate(pool, 's', ['floor', 'hang', 'wall']);
    expect(new Set(ids).size).toBe(3);
  });
  it('leaves out what another crate already held', () => {
    expect(pickCrate(pool, 's', ['floor', 'wall'], ['f1', 'w2'])).toEqual(['f2', 'w1']);
  });
  it('is empty for an empty pool', () => {
    expect(pickCrate([], 's', ['floor'])).toEqual([]);
  });
  it('tops the starter pieces up with the least expensive common ones and skips what is owned', () => {
    const all = [item('s-floor', 'floor'), item('s-owned', 'wall'), item('dear', 'wall', false, 90), item('cheap', 'wall', false, 20), item('mid', 'wall', false, 40), item('mid2', 'wall', false, 50)];
    expect(cratePool(all, ['floor', 'wall'], new Set(['s-owned'])).map((i) => i.id)).toEqual(['cheap', 'mid', 'mid2', 's-floor']);
  });
});

describe('paw flags', () => {
  const theirs = (id: string, at: number, room: Fake['at'] = 'commons', by = YOU): Fake => ({ id, owner: 'raft', at: room, spot: { x: 3, depth: 0 }, extra: { arrived: { by, at } } });
  const ids = (fakes: Fake[], seen: number, tapped: string[] = []) => flags(den(fakes), ME, [entryGap(seen, NOW)], new Set(tapped)).shown.map((p) => p.id);
  it('starts a first visit with none', () => {
    expect(ids([theirs('a', NOW - 5)], 0)).toEqual([]);
  });
  it('marks only what my partner brought in while I was away', () => {
    const fakes = [theirs('old', 10), theirs('new', 200), theirs('own', 200, 'commons', ME), theirs('nook', 300, 'east'), theirs('watched', NOW + 5), theirs('put-away', 200, 'chest')];
    expect(ids(fakes, 100)).toEqual(['nook', 'new']);
    expect(ids(fakes, 100, ['nook'])).toEqual(['new']);
  });
  it('shows the five newest and counts the rest', () => {
    const view = flags(den(Array.from({ length: 8 }, (_, i) => theirs(`p${i}`, 200 + i))), ME, [entryGap(100, NOW)], new Set());
    expect(view.shown.map((p) => p.id)).toEqual(['p7', 'p6', 'p5', 'p4', 'p3']);
    expect(view.more).toBe(3);
  });
});

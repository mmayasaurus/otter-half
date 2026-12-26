// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { composeVoyageStory } from './compose';
import { HIDDEN_COVES } from './coves';
import { FINN, MAPLE, aboard, context } from './fixtures';
import {
  COVES, DISCOVERIES, FACTS, USAGE, commitStory, recordDiscovery, reviveCove, syncHiddenCoves, unlockFact, usageOps, useDiscoveries,
  useFacts, useHiddenCoves, useNeighboursMet, useStoryInputs,
} from './logs';
import { PACK } from './pack/content';
import { world } from './testing/fakeSdk';
import type { VoyageStory } from './types';

const goods = vi.hoisted(() => ({ granted: new Map<string, string>(), breakAt: '' }));
const paid = vi.hoisted(() => ({ rewards: new Map<string, unknown>(), posts: new Map<string, { text: string }>(), broken: false }));

vi.mock('@/core/sdk', () => import('./testing/fakeSdk'));
vi.mock('@/core/services', () => ({
  rewards: { grant: async (g: { key: string }) => { if (paid.broken) throw new Error('signal lost'); if (!paid.rewards.has(g.key)) paid.rewards.set(g.key, g); return {}; } },
  activity: { post: async (p: { key: string; text: string }) => { if (paid.broken) throw new Error('signal lost'); if (!paid.posts.has(p.key)) paid.posts.set(p.key, p); } },
}));
vi.mock('@/kits/pet-goods-kit', async () => ({
  // the links themselves are proved against the real catalog in tracks.test.ts
  CATALOG: Object.fromEntries((await import('./goodsLinks')).allLinks().map((l) => [l.id, {}])),
  useGoodsReady: () => true,
  useInventory: () => [{ itemId: 'post-tall-green' }, { itemId: 'post-tall-green' }],
  grantItem: async (id: string, o: { key: string }) => {
    if (goods.breakAt === id) throw new Error('signal lost');
    if (!goods.granted.has(o.key)) goods.granted.set(o.key, id);
  },
}));

/** One look through a hook, on whichever phone is in use. */
function read<T>(hook: () => T): T {
  let value: T | undefined;
  function Probe(): null { value = hook(); return null; }
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<Probe />));
  act(() => root.unmount());
  return value as T;
}
const story = (seed = 'v1', over = {}): VoyageStory => composeVoyageStory(context({ seed, crew: [aboard(MAPLE, 'paddling', 'shared-snack'), aboard(FINN)], ...over }), PACK);

beforeAll(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => {
  world.reset();
  goods.granted.clear(); goods.breakAt = '';
  paid.rewards.clear(); paid.posts.clear(); paid.broken = false;
});

describe('discoveries and facts', () => {
  it('records who was there, and says what is new', async () => {
    expect(await recordDiscovery('ce-glass-bead')).toEqual({ isNew: true });
    expect(await recordDiscovery('ce-glass-bead', { by: ['m_b'] })).toEqual({ isNew: false });
    expect(read(useDiscoveries)).toMatchObject([{ id: 'ce-glass-bead', by: ['m_a', 'm_b'], times: 2 }]);
    await expect(recordDiscovery('nope')).rejects.toThrow(/nope/);
  });

  it('merges two offline phones into one document', async () => {
    world.offline('a'); world.offline('b');
    expect((await recordDiscovery('tg-tall-hall')).isNew).toBe(true);
    world.use('b');
    expect((await recordDiscovery('tg-tall-hall')).isNew).toBe(true);
    world.online('a'); world.online('b');
    expect(world.size(DISCOVERIES)).toBe(1);
    expect(world.server(DISCOVERIES, 'tg-tall-hall')).toEqual({ by: { m_a: true, m_b: true }, n: 2 });
  });

  it('unlocks a fact once and remembers where it came from', async () => {
    expect(await unlockFact('fact-anvil', 'd:ms-anvil-stone')).toEqual({ isNew: true });
    expect(await unlockFact('fact-anvil', 'nb:gust')).toEqual({ isNew: false });
    expect(world.server(FACTS, 'fact-anvil')).toEqual({ by: { m_a: true }, via: 'd:ms-anvil-stone' });
    expect(read(useFacts)).toEqual(['fact-anvil']);
  });
});

describe('commitStory', () => {
  it('writes everything the partner needs to see', async () => {
    const s = story();
    const found = PACK.discoveries.find((d) => d.id === s.discoveryId)!;
    const result = await commitStory('v1', s, ['m_a', 'm_b']);
    expect(result.newDiscovery).toBe(true);
    if (found.factId) expect(result.newFacts).toContain(found.factId);
    world.use('b');
    expect(read(useDiscoveries)).toMatchObject([{ id: s.discoveryId, by: ['m_a', 'm_b'], times: 1 }]);
    expect(read(useNeighboursMet)).toEqual([{ id: s.neighbourId, times: 1 }]);
    expect([...read(useFacts)].sort()).toEqual([...result.newFacts].sort());
    const inputs = read(useStoryInputs);
    expect(inputs).toMatchObject({ ready: true, seen: [s.discoveryId], owned: ['post-tall-green'] });
    for (const id of s.lineIds) expect(inputs.usage[id], id).toBe(1);
    expect(Object.keys(inputs.usage).length).toBe(new Set(s.lineIds).size);
  });

  it('does no harm when both phones commit the same story', async () => {
    const s = story();
    await commitStory('v1', s, ['m_a', 'm_b']);
    world.use('b');
    const again = await commitStory('v1', s, ['m_a', 'm_b']);
    expect(again).toEqual({ newDiscovery: false, newFacts: [] });
    expect(read(useDiscoveries)).toMatchObject([{ times: 2 }]);
    expect(world.size(DISCOVERIES)).toBe(1);
  });

  it('feeds eight voyages into eight different finds', async () => {
    for (let i = 0; i < 8; i++) {
      const { seen, usage, owned } = read(useStoryInputs);
      await commitStory(`v${i}`, story(`v${i}`, { seen, usage, owned }), ['m_a']);
    }
    expect(read(useDiscoveries)).toHaveLength(8);
    const { seen, usage } = read(useStoryInputs);
    const back = story('v9', { seen, usage });
    expect(back.isRevisit).toBe(true);
    expect((await commitStory('v9', back, ['m_a'])).newDiscovery).toBe(false);
  });

  it('works with no signal', async () => {
    world.offline('a');
    expect((await commitStory('v1', story(), ['m_a'])).newDiscovery).toBe(true);
    expect(world.size(DISCOVERIES)).toBe(0);
    world.online('a');
    expect(world.size(DISCOVERIES)).toBe(1);
    expect(world.size(USAGE)).toBeGreaterThan(3);
  });

  it('turns line ids into one increment each, in fields the server accepts', () => {
    expect(usageOps(['sk:drift-1', 'sk:drift-1', 'nbline:old-sunny-3', 'broken', ':x', 'y:'])).toEqual([
      { op: 'inc', coll: USAGE, id: 'sk', field: 'drift-1', by: 1 }, { op: 'inc', coll: USAGE, id: 'nbline', field: 'old-sunny-3', by: 1 },
    ]);
    for (const id of story().lineIds) expect(id).toMatch(/^[a-z]+:[a-z0-9-]+$/);
    expect(story().lineIds.length).toBeLessThan(40);
  });
});

describe('hidden coves', () => {
  const state = (id: string): string | undefined => world.server(COVES, id)?.state as string | undefined;

  it('always shows thirteen rows and keeps the larger count', async () => {
    expect(read(useHiddenCoves)).toHaveLength(13);
    expect(await syncHiddenCoves({ coupleTides: 9 })).toEqual({ found: [] });
    expect(await syncHiddenCoves({ coupleTides: 12 })).toEqual({ found: ['thimble-cove'] });
    await syncHiddenCoves({ coupleTides: 4, sketches: 2 });
    expect(world.server(COVES, '_counts')).toEqual({ coupleTides: 12, sketches: 2 });
    const row = read(useHiddenCoves)[0]!;
    expect(row).toMatchObject({ id: 'thimble-cove', state: 'found', ready: false, progress: [{ key: 'coupleTides', have: 12, need: 20 }] });
    expect(paid.rewards.size + paid.posts.size).toBe(0);
  });

  it('revives once when both tap together, and finds the next one only on the next sync', async () => {
    await syncHiddenCoves({ coupleTides: 25 });
    let theirs: unknown;
    world.beforeNextCompare(async () => { world.use('b'); theirs = await reviveCove('thimble-cove', { feature: 'pet-cove' }); });
    const mine = await reviveCove('thimble-cove', { feature: 'pet-cove' });
    expect(mine).toEqual({ ok: true, items: [] });
    expect(theirs).toMatchObject({ ok: true });
    const { items } = theirs as { items: string[] };
    expect(items.length).toBeGreaterThan(0);
    expect([...goods.granted.values()].sort()).toEqual([...items].sort());
    expect([...paid.rewards.values()]).toMatchObject([{ pearls: 1, xp: 30, reason: 'Word back from Thimble Cove', feature: 'pet-cove' }]);
    expect([...paid.posts.values()]).toMatchObject([{ text: 'heard back from Thimble Cove', together: true }]);
    expect(state('lantern-notch')).toBeUndefined();
    expect(await syncHiddenCoves({})).toEqual({ found: ['lantern-notch'] });
  });

  it('says no kindly when not ready, unknown or offline', async () => {
    expect(await reviveCove('thimble-cove', { feature: 'pet-cove' })).toEqual({ ok: false, items: [] });
    await syncHiddenCoves({ coupleTides: 12 });
    expect(await reviveCove('thimble-cove', { feature: 'pet-cove' })).toEqual({ ok: false, items: [] });
    await syncHiddenCoves({ coupleTides: 20 });
    world.offline('a');
    expect(await reviveCove('thimble-cove', { feature: 'pet-cove' })).toEqual({ ok: false, items: [] });
    expect(await syncHiddenCoves({ coupleTides: 30 })).toEqual({ found: [] });
    expect(state('thimble-cove')).toBe('found');
  });

  it('finishes an interrupted delivery later, without paying twice', async () => {
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await syncHiddenCoves({ coupleTides: 20 });
    goods.breakAt = HIDDEN_COVES[0]!.itemSet[1]!;
    const first = await reviveCove('thimble-cove', { feature: 'pet-cove' });
    expect(first.items).toHaveLength(1);
    goods.breakAt = '';
    world.use('b');
    await syncHiddenCoves({});
    expect(goods.granted.size, 'the first phone still has a minute').toBe(1);
    world.advance(61_000);
    await syncHiddenCoves({});
    expect(goods.granted.size).toBe(2);
    expect(paid.rewards.size).toBe(1);
    expect(paid.posts.size).toBe(1);
    expect(world.server(COVES, 'thimble-cove')).toMatchObject({ state: 'revived', sent: true });
    quiet.mockRestore();
  });

  it('keeps the gifts when the Pearl or the post fails, and sends those later', async () => {
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await syncHiddenCoves({ coupleTides: 20 });
    paid.broken = true;
    const first = await reviveCove('thimble-cove', { feature: 'pet-cove' });
    expect(first).toMatchObject({ ok: true });
    expect(first.items).toHaveLength(HIDDEN_COVES[0]!.itemSet.length);
    expect(world.server(COVES, 'thimble-cove')).not.toHaveProperty('sent');
    world.advance(61_000);
    await expect(syncHiddenCoves({}), 'still broken: a sync does not fail over it').resolves.toBeDefined();
    paid.broken = false;
    await syncHiddenCoves({});
    expect([paid.rewards.size, paid.posts.size, goods.granted.size]).toEqual([1, 1, first.items.length]);
    expect(world.server(COVES, 'thimble-cove')).toMatchObject({ state: 'revived', sent: true });
    quiet.mockRestore();
  });
});

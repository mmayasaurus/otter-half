import { describe, expect, it, vi } from 'vitest';
import { COLL, GRANTS_KEY, PENDING_KEY } from '../logic/docs';
import type { OwnedDoc } from '../logic/docs';
import { pocketOf } from '../logic/giftState';
import { makeRng } from '../logic/random';
import { computeStall, ownershipIndex } from '../logic/stall';
import { ownership } from '../logic/visibility';
import { shownWishes } from '../logic/wishRules';
import { CATALOG } from '../catalog';
import { RETRY_MS } from '../store/retry';
import { createWorld } from '../testkit';
import type { Phone, World } from '../testkit';

const DAY = 86_400_000;
const owned = (w: World): { id: string; data: OwnedDoc }[] => w.all(COLL.owned) as { id: string; data: OwnedDoc }[];
const of = (w: World, itemId: string): { id: string; data: OwnedDoc }[] => owned(w).filter((o) => o.data.itemId === itemId);
const both = async (w: World): Promise<void> => { await w.a.goods.boot.ready(); await w.b.goods.boot.ready(); };
const pocket = (p: Phone): string[] => pocketOf(p.goods.cache.gifts(), p.goods.cache.pockets(), p.deps.me()!.id, p.deps.now()).map((r) => r.id);
const sees = (p: Phone, itemId: string) => ownership(p.goods.cache.owned(), p.deps.me()!.id, p.deps.partner()?.id ?? null, p.goods.cache.opened(), itemId);
const settle = (): Promise<void> => new Promise((r) => { setTimeout(r, 0); });
const code = (p: Promise<unknown>): Promise<string> => p.then(() => 'ok', (e: { code?: string }) => e.code ?? String(e));

describe('starter kit', () => {
  it('arrives once per member and once for the Raft, across reloads and devices', async () => {
    const w = createWorld();
    await Promise.all([w.a.goods.boot.ready(), w.b.goods.boot.ready()]);
    await w.a.restart().goods.boot.ready();
    await w.extra('a').goods.boot.ready();
    expect(owned(w)).toHaveLength(4 + 4 + 3);
    expect(of(w, 'decor-reed-mat').map((o) => o.data.owner).sort()).toEqual(['memberA', 'memberB']);
    expect(of(w, 'blanket-kelp-weave').map((o) => o.data.owner)).toEqual(['raft']);
    expect(w.a.toasts).toEqual([]);
  });
  it('is not handed out again after something was given away, even by a phone that is behind', async () => {
    const w = createWorld();
    await both(w);
    const gift = await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.keep-smooth-pebble'], deliver: 'now' });
    await w.b.goods.gifts.openGift(gift.id);
    await w.a.restart().goods.boot.ready();
    expect(of(w, 'keep-smooth-pebble').map((o) => o.data.owner)).toEqual(['memberB', 'memberB']);
  });
  it('waits for a signal instead of guessing', async () => {
    const w = createWorld();
    w.a.setOnline(false);
    await w.a.goods.boot.ready();
    expect(owned(w)).toHaveLength(0);
    w.a.setOnline(true);
    await settle();
    expect(owned(w)).toHaveLength(7);
  });
});

describe('granting', () => {
  it('gives one thing per key, whoever asks and however often', async () => {
    const w = createWorld();
    await both(w);
    const opts = { to: 'raft', via: 'voyage', key: 'voyage:v1:find' } as const;
    const [x, y] = await Promise.all([w.a.goods.inventory.grantItem('keep-echo-shell', opts), w.b.goods.inventory.grantItem('keep-echo-shell', opts)]);
    expect(x.id).toBe(y.id);
    expect((await w.a.goods.inventory.grantItem('keep-echo-shell', opts)).fresh).toBe(false);
    expect(of(w, 'keep-echo-shell')).toHaveLength(1);
  });
  it('turns repeats into tints, then stops', async () => {
    const w = createWorld();
    const g = () => w.a.goods.inventory.grantItem('keep-stipe-whistle', { to: 'memberA', via: 'voyage' });
    expect(await g()).toMatchObject({ fresh: true, id: 'g.memberA.keep-stipe-whistle' });
    expect(await g()).toMatchObject({ fresh: true, variant: 'ember' });
    expect(await g()).toMatchObject({ fresh: false, id: 'g.memberA.keep-stipe-whistle' });
    expect(w.a.toasts).toHaveLength(2);
    await w.a.goods.inventory.grantItem('keep-night-shell', { to: 'memberA', via: 'voyage', quiet: true });
    expect(w.a.toasts).toHaveLength(2);
  });
  it('makes a fresh copy after the first was given away', async () => {
    const w = createWorld();
    const first = await w.a.goods.inventory.grantItem('keep-spray-glass', { to: 'memberA', via: 'voyage' });
    await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [first.id], deliver: 'now' });
    expect(await w.a.goods.inventory.grantItem('keep-spray-glass', { to: 'memberA', via: 'voyage' })).toMatchObject({ fresh: true, id: `${first.id}-2` });
  });
  it('keeps loom blankets apart, and wants a key for them', async () => {
    const w = createWorld();
    const inv = w.a.goods.inventory;
    expect(await code(inv.grantItem('blanket-loom', { to: 'raft', via: 'loom' }))).toBe('key-required');
    expect(await code(inv.grantItem('nothing', { to: 'raft', via: 'loom' }))).toBe('unknown-item');
    expect(await code(inv.grantItem('keep-echo-shell', { to: 'raft', via: 'loom', variant: 'plaid' }))).toBe('unknown-item');
    const a = await inv.grantItem('blanket-loom', { to: 'raft', via: 'loom', key: 'loom:1', meta: { seed: 'q', day: '2026-03-10' } });
    const b = await inv.grantItem('blanket-loom', { to: 'raft', via: 'loom', key: 'loom:2' });
    const again = await inv.grantItem('blanket-loom', { to: 'raft', via: 'loom', key: 'loom:1' });
    expect(a.id).not.toBe(b.id);
    expect(again).toMatchObject({ id: a.id, fresh: false, meta: { seed: 'q' } });
  });
  it('works offline and catches up', async () => {
    const w = createWorld();
    await both(w);
    w.a.setOnline(false);
    await w.a.goods.inventory.grantItem('keep-echo-shell', { to: 'memberA', via: 'voyage' });
    expect(w.a.goods.inventory.owns('keep-echo-shell')).toBe(true);
    expect(w.b.goods.inventory.owns('keep-echo-shell')).toBe(false);
    w.a.setOnline(true);
    await settle();
    expect(w.b.goods.inventory.owns('keep-echo-shell')).toBe(true);
    expect(w.a.storage.has(GRANTS_KEY)).toBe(false);
  });
  it('edits meta and use, and will not invent a thing', async () => {
    const w = createWorld();
    const { id } = await w.a.goods.inventory.grantItem('stone-drum', { to: 'memberA', via: 'keystone', meta: { wear: 1, from: 'x' } });
    await w.a.goods.inventory.setMeta(id, { wear: 2, from: null });
    await w.a.goods.inventory.markInUse(id, 'pouch');
    expect(w.b.goods.inventory.getOwned(id)).toMatchObject({ meta: { wear: 2 }, inUse: 'pouch' });
    await w.a.goods.inventory.setMeta(id, Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, i])));
    expect(Object.keys(w.b.goods.inventory.getOwned(id)?.meta ?? {})).toHaveLength(8);
    await w.a.goods.inventory.markInUse(id, null);
    expect(w.b.goods.inventory.getOwned(id)).not.toHaveProperty('inUse');
    expect(await code(w.a.goods.inventory.markInUse('ghost', 'holt'))).toBe('not-yours');
    expect(of(w, 'ghost')).toHaveLength(0);
  });
});

describe('buying', () => {
  it('pays once and leaves a live thing', async () => {
    const w = createWorld();
    const r = await w.a.goods.purchases.purchase('hat-limpet');
    expect(r).toMatchObject({ ok: true, owned: [{ itemId: 'hat-limpet', owner: 'memberA' }] });
    expect(w.wallet.shells).toBe(955);
    expect(of(w, 'hat-limpet')[0]?.data).not.toHaveProperty('hold');
    expect(of(w, 'hat-limpet')[0]?.data.paid).toEqual({ shells: 45 });
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
    expect(w.feed).toEqual([]);
    expect(await w.a.goods.purchases.purchase('hat-limpet')).toEqual({ ok: false, reason: 'owned' });
  });
  it('leaves nothing behind when the purse says no at the till', async () => {
    const w = createWorld();
    await both(w);
    w.hooks.beforeSpend = () => { w.wallet.shells = 0; };
    expect(await w.a.goods.purchases.purchase('hat-limpet')).toEqual({ ok: false, reason: 'funds' });
    expect(of(w, 'hat-limpet')).toHaveLength(0);
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
  });
  it('takes no money when somebody got there first', async () => {
    const w = createWorld({ pearls: 50 });
    await both(w);
    const [x, y] = await Promise.all([w.a.goods.purchases.purchase('duo-raft-knot'), w.b.goods.purchases.purchase('duo-raft-knot')]);
    expect([x.ok, y.ok].filter(Boolean)).toHaveLength(1);
    expect([x, y].find((r) => !r.ok)).toEqual({ ok: false, reason: 'owned' });
    expect(w.spends).toHaveLength(1);
    expect(of(w, 'duo-raft-knot')).toHaveLength(1);
  });
  it('says offline, before and during', async () => {
    const w = createWorld();
    await both(w);
    w.a.setOnline(false);
    expect(await w.a.goods.purchases.purchase('hat-limpet')).toEqual({ ok: false, reason: 'offline' });
    w.a.setOnline(true);
    w.hooks.beforeSpend = () => { w.a.setOnline(false); };
    expect(await w.a.goods.purchases.purchase('hat-limpet')).toEqual({ ok: false, reason: 'offline' });
    w.a.setOnline(true);
    w.hooks = {};
    await settle();
    expect(of(w, 'hat-limpet')).toHaveLength(0);
    expect(w.wallet.shells).toBe(1000);
    expect((await w.a.goods.purchases.purchase('hat-limpet')).ok).toBe(true);
  });
  it('wants a clear word before a second copy of decor', async () => {
    const w = createWorld();
    const buy = (another?: boolean) => w.a.goods.purchases.purchase('decor-fog-bell', another ? { another } : {});
    expect((await buy()).ok).toBe(true);
    expect(await buy()).toEqual({ ok: false, reason: 'owned' });
    expect((await buy(true)).ok).toBe(true);
    expect((await buy(true)).ok).toBe(true);
    expect(of(w, 'decor-fog-bell')).toHaveLength(3);
    expect((await w.a.goods.purchases.purchase('decor-fog-bell', { for: 'raft' })).ok).toBe(true);
  });
  it('buys a pair as two or not at all', async () => {
    const pair = { ...CATALOG['hat-limpet']!, id: 'test-pair', duo: true, price: { pearls: 6 } };
    const w = createWorld();
    w.a.deps.catalog = { ...CATALOG, 'test-pair': pair };
    const r = await w.a.goods.purchases.purchase('test-pair');
    expect(r.ok && r.owned.map((o) => o.owner)).toEqual(['memberA', 'memberB']);
    const docs = of(w, 'test-pair');
    expect(docs[0]?.data.pair).toBe(docs[1]?.id);
    expect(docs[1]?.data.pair).toBe(docs[0]?.id);
    const w2 = createWorld();
    w2.a.deps.catalog = { ...CATALOG, 'test-pair': pair };
    await both(w2);
    w2.hooks.beforeSpend = () => { w2.wallet.pearls = 0; };
    expect((await w2.a.goods.purchases.purchase('test-pair')).ok).toBe(false);
    expect(of(w2, 'test-pair')).toHaveLength(0);
  });
  it('posts one line for a Pearl thing', async () => {
    const w = createWorld();
    await w.a.goods.purchases.purchase('duo-tandem-float', { feature: 'pet-market' });
    expect(w.feed).toEqual([expect.objectContaining({ text: 'brought home the Tandem Float', together: true, feature: 'pet-market' })]);
    expect(w.wallet.pearls).toBe(42);
  });
  it('does not confuse a thing bought to give with one of my own', async () => {
    const w = createWorld();
    const gift = await w.a.goods.purchases.purchase('hat-limpet', { for: 'gift' });
    expect(gift.ok && gift.owned[0]?.id.startsWith('p.')).toBe(true);
    expect(w.a.goods.inventory.owns('hat-limpet')).toBe(false);
    expect((await w.a.goods.purchases.purchase('hat-limpet')).ok).toBe(true);
    if (gift.ok) await w.a.goods.gifts.unstash(gift.owned[0]!.id);
    expect(sees(w.a, 'hat-limpet').copies).toBe(2);
  });
});

describe('a purchase cut short', () => {
  /** The app dies at the till: nothing that phone tries after this point reaches the server or its own storage. */
  const crash = async (when: 'beforeSpend' | 'afterSpend', itemId = 'hat-limpet'): Promise<World> => {
    const w = createWorld();
    await both(w);
    const dead = async (): Promise<never> => { throw new Error('dead'); };
    w.hooks[when] = () => {
      Object.assign(w.a.deps, { db: { ...w.a.deps.db, batch: dead, update: dead }, refund: dead, storage: { get: () => null, set: () => undefined, remove: () => undefined } });
      throw new Error('crash');
    };
    await w.a.goods.purchases.purchase(itemId).catch(() => undefined);
    w.hooks = {};
    await settle();
    return w;
  };
  it('undoes a claim that was never paid', async () => {
    const w = await crash('beforeSpend');
    expect(of(w, 'hat-limpet')).toHaveLength(1);
    expect(JSON.parse(w.a.storage.get(PENDING_KEY) ?? '{}')).toMatchObject({ phase: 'intent' });
    await w.a.restart().goods.boot.ready();
    expect(of(w, 'hat-limpet')).toHaveLength(0);
    expect(w.wallet.shells).toBe(1000);
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
  });
  it('gives the money back when it died between paying and noting it down', async () => {
    const w = await crash('afterSpend');
    expect(w.wallet.shells).toBe(955);
    await w.a.restart().goods.boot.ready();
    expect(of(w, 'hat-limpet')).toHaveLength(0);
    expect(w.wallet.shells).toBe(1000);
    await w.extra('a').goods.boot.ready();
    expect(w.wallet.shells).toBe(1000);
  });
  it('gives it back from another device too, once the claim is old', async () => {
    const w = await crash('afterSpend');
    w.clock.now += 11 * 60_000;
    await w.extra('a').goods.boot.ready();
    expect(of(w, 'hat-limpet')).toHaveLength(0);
    expect(w.wallet.shells).toBe(1000);
    // the first phone finds nothing left to do
    await w.a.restart().goods.boot.ready();
    expect(w.wallet.shells).toBe(1000);
    expect(of(w, 'hat-limpet')).toHaveLength(0);
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
  });
  it('waits for a signal before it undoes anything', async () => {
    const w = await crash('afterSpend');
    const again = w.a.restart();
    again.setOnline(false);
    await again.goods.boot.ready();
    expect(w.a.storage.has(PENDING_KEY)).toBe(true);
    expect(await again.goods.purchases.purchase('hat-limpet')).toEqual({ ok: false, reason: 'offline' });
    again.setOnline(true);
    await settle();
    expect(w.wallet.shells).toBe(1000);
    expect(of(w, 'hat-limpet')).toHaveLength(0);
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
  });
  it('asks for the money back when the answer from the till got lost', async () => {
    const w = createWorld();
    await both(w);
    w.hooks.afterSpend = () => { throw Object.assign(new Error('timeout'), { name: 'OfflineError' }); };
    expect(await w.a.goods.purchases.purchase('hat-limpet')).toEqual({ ok: false, reason: 'offline' });
    w.hooks = {};
    // trying again at once settles the first attempt before it pays for the second
    expect((await w.a.goods.purchases.purchase('hat-limpet')).ok).toBe(true);
    expect(w.wallet.shells).toBe(955);
    expect(of(w, 'hat-limpet')).toHaveLength(1);
  });
  it('finishes one that was paid', async () => {
    const w = createWorld();
    await both(w);
    const id = 'g.memberA.hat-limpet';
    await w.a.deps.db.set(COLL.owned, id, { itemId: 'hat-limpet', owner: 'memberA', acquiredAt: 1, via: 'market', hold: { by: 'memberA', at: w.clock.now } });
    w.a.storage.set(PENDING_KEY, JSON.stringify({ ids: [id], phase: 'spent', at: w.clock.now, by: 'memberA' }));
    const again = w.a.restart();
    await again.goods.boot.ready();
    expect(again.goods.inventory.owns('hat-limpet')).toBe(true);
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
  });
  it('tries again by itself when no answer came although the signal never looked gone', async () => {
    const w = createWorld();
    await both(w);
    const lost = Object.assign(new Error('timeout'), { name: 'OfflineError' });
    const { refund } = w.a.deps;
    w.a.deps.refund = async () => { throw lost; };
    w.hooks.afterSpend = () => { throw lost; };
    vi.useFakeTimers();
    try {
      expect(await w.a.goods.purchases.purchase('hat-limpet')).toEqual({ ok: false, reason: 'offline' });
      await vi.advanceTimersByTimeAsync(RETRY_MS); // still no answer
      expect(w.wallet.shells).toBe(955);
      w.a.deps.refund = refund;
      await vi.advanceTimersByTimeAsync(RETRY_MS);
      expect(w.wallet.shells).toBe(1000);
      expect(of(w, 'hat-limpet')).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it('leaves nothing behind when a paid claim was undone on another device meanwhile', async () => {
    const w = createWorld();
    await both(w);
    w.a.storage.set(PENDING_KEY, JSON.stringify({ ids: ['g.memberA.hat-limpet'], phase: 'spent', at: w.clock.now, by: 'memberA' }));
    await w.a.restart().goods.boot.ready();
    expect(w.a.deps.db.get(COLL.owned, 'g.memberA.hat-limpet')).toBeUndefined();
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
    expect((await w.a.goods.purchases.purchase('hat-limpet')).ok).toBe(true);
  });
  it('sweeps an old claim of mine without a marker, and never my partner’s', async () => {
    const w = createWorld();
    await both(w);
    const hold = (by: string, at: number) => ({ itemId: 'hat-limpet', owner: by, acquiredAt: 1, via: 'market', hold: { by, at } });
    await w.a.deps.db.set(COLL.owned, 'g.memberA.hat-limpet', hold('memberA', w.clock.now));
    await w.b.deps.db.set(COLL.owned, 'g.memberB.hat-limpet', hold('memberB', w.clock.now));
    w.clock.now += 9 * 60_000;
    await w.a.restart().goods.boot.ready();
    expect(of(w, 'hat-limpet')).toHaveLength(2);
    w.clock.now += 2 * 60_000;
    await w.a.restart().goods.boot.ready();
    expect(of(w, 'hat-limpet').map((o) => o.data.owner)).toEqual(['memberB']);
  });
  it('shrugs at a marker it cannot read', async () => {
    const w = createWorld();
    w.a.storage.set(PENDING_KEY, '{broken');
    await w.a.goods.boot.ready();
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
  });
});

describe('asking first', () => {
  it('spends only on a yes, and once', async () => {
    const w = createWorld({ mode: 'ask-first' });
    await both(w);
    const r = await w.a.goods.purchases.purchase('duo-tandem-float');
    expect(r).toMatchObject({ ok: false, reason: 'needs-partner-ok' });
    const askId = r.ok ? '' : r.askId!;
    expect(w.spends).toEqual([]);
    expect(w.notices).toEqual([expect.objectContaining({ to: 'memberB', title: 'Robin picked out the Tandem Float', body: '8 Pearls. Shall we?' })]);
    expect(await w.a.goods.purchases.purchase('duo-tandem-float')).toMatchObject({ askId });
    expect(await w.b.goods.purchases.purchase('duo-tandem-float')).toMatchObject({ askId });
    expect(w.all(COLL.asks)).toHaveLength(1);

    const [x, y] = await Promise.all([w.b.goods.asks.answerAsk(askId, 'yes'), w.extra('b').goods.asks.answerAsk(askId, 'yes')]);
    await settle();
    expect([x.ok, y.ok].filter(Boolean)).toHaveLength(1);
    expect(w.spends).toEqual([{ pearls: 8 }]);
    expect(of(w, 'duo-tandem-float')).toHaveLength(1);
    expect(w.all(COLL.asks)[0]?.data).toMatchObject({ state: 'approved', ownedIds: ['g.raft.duo-tandem-float'] });
    expect(w.cleared).toContain(`pet-goods-kit:ask:${askId}`);
    expect(w.notices.at(-1)).toMatchObject({ to: 'memberA', title: 'The Tandem Float is ours' });
  });
  it('takes not now quietly', async () => {
    const w = createWorld({ mode: 'ask-first' });
    await both(w);
    const r = await w.a.goods.purchases.purchase('duo-raft-knot');
    const id = r.ok ? '' : r.askId!;
    const before = w.notices.length;
    expect(await w.b.goods.asks.answerAsk(id, 'not-now')).toEqual({ ok: true, owned: [] });
    expect(w.notices).toHaveLength(before);
    expect(w.spends).toEqual([]);
    expect(w.all(COLL.asks)[0]?.data).toMatchObject({ state: 'later' });
    expect((await w.a.goods.purchases.purchase('duo-raft-knot'))).toMatchObject({ reason: 'needs-partner-ok' });
    expect(w.all(COLL.asks)).toHaveLength(2);
  });
  it('is over once the thing is here, however it got here', async () => {
    const w = createWorld({ mode: 'ask-first' });
    await both(w);
    const r = await w.a.goods.purchases.purchase('duo-tandem-float');
    const id = r.ok ? '' : r.askId!;
    w.mode.value = 'open';
    expect((await w.b.goods.purchases.purchase('duo-tandem-float')).ok).toBe(true);
    await settle();
    expect(w.all(COLL.asks)[0]?.data).toMatchObject({ state: 'approved', stateBy: 'memberB', ownedIds: ['g.raft.duo-tandem-float'] });
    expect(w.cleared).toContain(`pet-goods-kit:ask:${id}`);
    expect(w.spends).toEqual([{ pearls: 8 }]);
  });
  it('goes back to open when the Pearls are not there', async () => {
    const w = createWorld({ mode: 'ask-first', pearls: 1 });
    await both(w);
    const r = await w.a.goods.purchases.purchase('duo-raft-knot');
    const id = r.ok ? '' : r.askId!;
    expect(await w.b.goods.asks.answerAsk(id, 'yes')).toEqual({ ok: false, reason: 'funds' });
    await settle();
    expect(w.all(COLL.asks)[0]?.data).toMatchObject({ state: 'open' });
    await expect(w.a.goods.asks.answerAsk(id, 'yes')).rejects.toThrow();
    await w.a.goods.asks.withdrawAsk(id);
    expect(w.all(COLL.asks)[0]?.data).toMatchObject({ state: 'withdrawn' });
    expect(await w.b.goods.asks.answerAsk(id, 'yes')).toMatchObject({ ok: false, reason: 'not-for-sale' });
  });
  it('keeps to three, and treats an unknown mode as ask-first', async () => {
    const w = createWorld();
    w.mode.value = undefined;
    await both(w);
    for (const id of ['duo-raft-knot', 'duo-tandem-float', 'duo-two-cup-shelf']) expect(await w.a.goods.purchases.purchase(id)).toHaveProperty('askId');
    const fourth = await w.a.goods.purchases.purchase('duo-moonwatch-window');
    expect(fourth).toEqual({ ok: false, reason: 'needs-partner-ok' });
    expect(w.all(COLL.asks)).toHaveLength(3);
    expect(w.spends).toEqual([]);
  });
});

describe('wishes', () => {
  it('refuses a fourth, shows both phones, and leaves when bought', async () => {
    const w = createWorld();
    await both(w);
    const t = (id: string) => w.a.goods.wishes.toggleWish(id);
    for (const id of ['hat-limpet', 'decor-fog-bell', 'decor-float-ring']) { w.clock.now += 1; expect(await t(id)).toEqual({ wished: true }); }
    expect(await t('decor-tiny-sled')).toEqual({ wished: false, full: true });
    expect(shownWishes(w.b.goods.cache.wishes(), 'memberA', 'memberB', new Set())).toEqual(['hat-limpet', 'decor-fog-bell', 'decor-float-ring']);
    await w.a.goods.purchases.purchase('hat-limpet');
    expect(shownWishes(w.b.goods.cache.wishes(), 'memberA', 'memberB', new Set())).toEqual(['decor-fog-bell', 'decor-float-ring']);
    expect(await t('decor-fog-bell')).toEqual({ wished: false });
    expect(w.notices).toEqual([]);
  });
  it('can wish anew for something that came in a parcel', async () => {
    const w = createWorld();
    await both(w);
    const t = () => w.b.goods.wishes.toggleWish('decor-anemone-cushion');
    await t();
    const buy = await w.a.goods.purchases.purchase('decor-anemone-cushion', { for: 'gift' });
    const gift = await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [buy.ok ? buy.owned[0]!.id : ''], deliver: 'now' });
    await w.b.goods.gifts.openGift(gift.id);
    expect(await t()).toEqual({ wished: true });
    expect(shownWishes(w.a.goods.cache.wishes(), 'memberB', 'memberA', new Set())).toEqual(['decor-anemone-cushion']);
    expect(await t()).toEqual({ wished: false });
  });
});

describe('two phones: a gift now', () => {
  it('stays a surprise, and tells the sender nothing', async () => {
    const w = createWorld();
    await both(w);
    await w.b.goods.wishes.toggleWish('decor-anemone-cushion');
    const buy = await w.a.goods.purchases.purchase('decor-anemone-cushion', { for: 'gift' });
    expect(buy.ok).toBe(true);
    expect(sees(w.b, 'decor-anemone-cushion').copies).toBe(0);
    const ownedId = buy.ok ? buy.owned[0]!.id : '';
    const gift = await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [ownedId], note: ' For your spot. ', deliver: 'now' });
    expect(gift).toMatchObject({ state: 'sent', note: 'For your spot.', wrap: 'wrap-kelp-ribbon' });
    expect(w.notices).toEqual([expect.objectContaining({ to: 'memberB', kind: 'gift', title: "Something's in your pocket", key: `pet-goods-kit:gift:${gift.id}` })]);
    expect(sees(w.a, 'decor-anemone-cushion').theirs).toBe(true);
    expect(sees(w.b, 'decor-anemone-cushion').mine).toBe(false);
    expect(w.b.goods.inventory.owns('decor-anemone-cushion')).toBe(false);
    expect(shownWishes(w.b.goods.cache.wishes(), 'memberB', 'memberB', w.b.goods.cache.opened())).toEqual(['decor-anemone-cushion']);
    expect(shownWishes(w.a.goods.cache.wishes(), 'memberB', 'memberA', w.a.goods.cache.opened())).toEqual([]);
    expect(pocket(w.b)).toEqual([gift.id]);

    const everything = (p: Phone) => JSON.stringify(Object.values(COLL).map((c) => p.sees(c)));
    const before = everything(w.a);
    w.clock.now += 5000;
    const got = await w.b.goods.gifts.openGift(gift.id);
    expect(got).toEqual([expect.objectContaining({ id: ownedId, giftedBy: 'memberA', note: 'For your spot.', via: 'gift' })]);
    expect(everything(w.a)).toBe(before);
    expect(w.a.sees(COLL.pocket)).toEqual([]);
    expect(sees(w.b, 'decor-anemone-cushion').mine).toBe(true);
    expect(pocket(w.b)).toEqual([]);
    expect(await code(w.b.goods.gifts.openGift(gift.id))).toBe('not-in-pocket');
    expect(await code(w.a.goods.gifts.openGift(gift.id))).toBe('not-in-pocket');

    await w.b.goods.gifts.thankGift(gift.id, 'paw-squeeze');
    await w.b.goods.gifts.thankGift(gift.id, 'nose-boop');
    expect(w.notices.filter((n) => n.to === 'memberA')).toEqual([expect.objectContaining({ title: 'Sam sent a paw squeeze', body: 'For the parcel.' })]);
  });
  it('keeps to three a day, and to things that may be given', async () => {
    const w = createWorld();
    await both(w);
    const buy = async (item: string) => { const r = await w.a.goods.purchases.purchase(item, { another: true }); return r.ok ? r.owned[0]!.id : ''; };
    const send = (id: string, note?: string) => w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [id], deliver: 'now', ...(note ? { note } : {}) });
    const ids = [await buy('decor-fog-bell'), await buy('decor-fog-bell'), await buy('decor-fog-bell'), await buy('decor-fog-bell')];
    expect(await code(send(ids[0]!, 'x'.repeat(141)))).toBe('note-too-long');
    await w.a.goods.inventory.markInUse(ids[0]!, 'holt');
    expect(await code(send(ids[0]!))).toBe('not-giftable');
    await w.a.goods.inventory.markInUse(ids[0]!, null);
    expect(await code(send('g.raft.decor-driftwood-shelf'))).toBe('not-yours');
    for (const id of ids.slice(0, 3)) expect(await code(send(id))).toBe('ok');
    expect(w.a.goods.gifts.giftsLeftToday()).toBe(0);
    expect(await code(send(ids[3]!))).toBe('daily-limit');
    w.clock.now += DAY;
    expect(await code(send(ids[3]!))).toBe('ok');
    await w.b.goods.gifts.openGift(pocket(w.b)[0]!);
    expect(await code(w.b.goods.gifts.sendGift({ to: 'memberA', ownedIds: [ids[0]!], deliver: 'now' }))).toBe('not-giftable');
  });
  it('fills the pocket three at a time', async () => {
    const w = createWorld();
    await both(w);
    const sent: string[] = [];
    for (const item of ['decor-fog-bell', 'decor-float-ring', 'decor-tiny-sled', 'decor-mended-net']) {
      const r = await w.a.goods.purchases.purchase(item, { for: 'gift' });
      sent.push((await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [r.ok ? r.owned[0]!.id : ''], deliver: 'now' })).id);
      w.clock.now += DAY / 2;
    }
    expect(pocket(w.b)).toEqual(sent.slice(0, 3));
    await w.b.goods.gifts.openGift(sent[0]!);
    expect(pocket(w.b)).toEqual(sent.slice(1));
  });
  it('sets off by itself when the signal returns', async () => {
    const w = createWorld();
    await both(w);
    w.a.setOnline(false);
    const g = await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.decor-reed-mat'], deliver: 'now' });
    expect(pocket(w.b)).toEqual([]);
    w.a.setOnline(true);
    expect(pocket(w.b)).toEqual([g.id]);
  });
});

describe('two phones: a rainy day', () => {
  it('surfaces one a day, without a word to the sender', async () => {
    const w = createWorld();
    await both(w);
    const send = async (id: string) => { w.clock.now += 1000; return (await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [id], deliver: 'rainy-day' })).id; };
    const one = await send('g.memberA.decor-reed-mat');
    const two = await send('g.memberA.decor-holdfast-stool');
    expect(w.notices).toEqual([]);
    expect(pocket(w.b)).toEqual([]);
    expect(await code(w.b.goods.gifts.openGift(one))).toBe('not-in-pocket');
    const giftsBefore = JSON.stringify(w.all(COLL.gifts));

    expect(await w.b.goods.gifts.releaseRainy()).toMatchObject({ id: one, state: 'in-pocket' });
    expect(await w.b.goods.gifts.releaseRainy()).toBeNull();
    expect(pocket(w.b)).toEqual([one]);
    expect(w.a.sees(COLL.pocket)).toEqual([]);
    expect(JSON.stringify(w.all(COLL.gifts))).toBe(giftsBefore);
    expect(await w.a.goods.gifts.releaseRainy()).toBeNull();
    w.clock.now += DAY;
    expect(await w.b.goods.gifts.releaseRainy()).toMatchObject({ id: two });
  });
  it('does not keep anything for ever', async () => {
    const w = createWorld();
    await both(w);
    const { id } = await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.decor-reed-mat'], deliver: 'rainy-day' });
    w.clock.now += 30 * DAY;
    expect(pocket(w.b)).toEqual([id]);
    expect(await w.b.goods.gifts.releaseRainy()).toBeNull();
    await w.b.goods.gifts.openGift(id);
    expect(w.b.sees(COLL.pocket)).toEqual([{ id, data: expect.objectContaining({ trigger: 'time' }) }]);
  });
  it('delivers a timed one on time', async () => {
    const w = createWorld();
    await both(w);
    const at = w.clock.now + 3_600_000;
    const { id } = await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.decor-reed-mat'], deliver: { at } });
    w.clock.now = at - 1;
    expect(pocket(w.b)).toEqual([]);
    w.clock.now = at;
    expect(pocket(w.b)).toEqual([id]);
    expect(w.notices).toEqual([]);
  });
});

describe('two phones: the stall', () => {
  it('is the same on both, and buying does not reshape it', async () => {
    const w = createWorld();
    await both(w);
    const cutoff = w.clock.now + 1;
    w.clock.now += 1000;
    const stall = (p: Phone) => computeStall(Object.values(CATALOG), '2026-03-10', 'raft', makeRng, { owned: ownershipIndex(p.goods.cache.owned(), CATALOG, 2, cutoff) });
    const before = stall(w.a);
    expect(stall(w.b)).toEqual(before);
    const second = before[1]!;
    expect((await w.a.goods.purchases.purchase(second.itemId)).ok).toBe(true);
    expect(w.wallet.shells).toBe(1000 - second.price.shells!);
    expect(stall(w.a)).toEqual(before);
    expect(stall(w.b)).toEqual(before);
  });
  it('keeps its shape when a thing from before today is given away', async () => {
    const w = createWorld();
    await both(w);
    for (const id of ['hat-limpet', 'decor-fog-bell']) await w.a.goods.purchases.purchase(id);
    w.clock.now += DAY;
    const cutoff = w.clock.now;
    const index = (p: Phone) => ownershipIndex(p.goods.cache.owned(), CATALOG, 2, cutoff);
    const before = index(w.a);
    expect(before.get('hat-limpet')).toBe(1);
    w.clock.now += 1000;
    await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.hat-limpet', 'g.memberA.decor-fog-bell'], deliver: 'rainy-day' });
    expect(index(w.a)).toEqual(before);
    expect(index(w.b)).toEqual(before);
    // and it counts for its new owner from the next day on
    expect(ownershipIndex(w.b.goods.cache.owned(), CATALOG, 2, w.clock.now + DAY)).toEqual(before);
  });
});

describe('alone on the Raft', () => {
  it('buys with Pearls? no: duo things wait, everything else works', async () => {
    const w = createWorld({ paired: false, mode: 'ask-first' });
    expect(await w.a.goods.purchases.purchase('duo-raft-knot')).toEqual({ ok: false, reason: 'unpaired' });
    expect((await w.a.goods.purchases.purchase('decor-fog-bell')).ok).toBe(true);
    expect(await code(w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.decor-reed-mat'], deliver: 'now' }))).toBe('unpaired');
  });
});

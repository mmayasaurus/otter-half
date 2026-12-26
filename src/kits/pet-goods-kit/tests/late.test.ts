// Answers that come late or not at all: loot both phones hand out, and claims nobody heard back about.
import { describe, expect, it, vi } from 'vitest';
import { COLL, GRANTS_KEY, PENDING_KEY } from '../logic/docs';
import type { OwnedDoc } from '../logic/docs';
import { ANSWER_MS } from '../store/grants';
import { RETRY_MS } from '../store/retry';
import { createWorld } from '../testkit';
import type { World } from '../testkit';

const of = (w: World, itemId: string) => (w.all(COLL.owned) as { id: string; data: OwnedDoc }[]).filter((o) => o.data.itemId === itemId);
const both = async (w: World): Promise<void> => { await w.a.goods.boot.ready(); await w.b.goods.boot.ready(); };
const settle = (): Promise<void> => new Promise((r) => { setTimeout(r, 0); });
const noAnswer = (): never => { throw Object.assign(new Error('timeout'), { name: 'OfflineError' }); };
const loot = { to: 'memberA', via: 'voyage', key: 'voyage:v1:find' } as const;

describe('a grant that arrives late', () => {
  it('never takes back what was given away meanwhile', async () => {
    const w = createWorld();
    await both(w);
    w.b.setOnline(false);
    const mine = await w.a.goods.inventory.grantItem('keep-echo-shell', loot);
    const gift = await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [mine.id], deliver: 'now', note: 'For you' });
    await w.a.goods.inventory.setMeta(mine.id, { wear: 2 });
    const before = of(w, 'keep-echo-shell');
    expect(await w.b.goods.inventory.grantItem('keep-echo-shell', loot)).toMatchObject({ fresh: true, id: mine.id });
    w.b.setOnline(true);
    await settle();
    expect(of(w, 'keep-echo-shell')).toEqual(before);
    expect(w.b.storage.has(GRANTS_KEY)).toBe(false);
    expect(await w.b.goods.gifts.openGift(gift.id)).toEqual([expect.objectContaining({ id: mine.id, note: 'For you' })]);
  });
  it('without a key, gives a second copy its own place', async () => {
    const w = createWorld();
    await both(w);
    const second = w.extra('a');
    await second.goods.boot.ready();
    second.setOnline(false);
    const find = { to: 'memberA', via: 'voyage' } as const;
    const first = await w.a.goods.inventory.grantItem('keep-spray-glass', find);
    await w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [first.id], deliver: 'now' });
    await second.goods.inventory.grantItem('keep-spray-glass', find);
    second.setOnline(true);
    await settle();
    expect(of(w, 'keep-spray-glass').map((o) => [o.id, o.data.owner])).toEqual([[first.id, 'memberB'], [`${first.id}-2`, 'memberA']]);
  });
  it('is kept through a restart, with the edits made to it', async () => {
    const w = createWorld();
    await both(w);
    w.a.setOnline(false);
    const { id } = await w.a.goods.inventory.grantItem('stone-drum', { ...loot, meta: { wear: 1, from: 'x' } });
    await w.a.goods.inventory.setMeta(id, { from: null, line: 'Hm.' });
    await w.a.goods.inventory.markInUse(id, 'pouch');
    const again = w.a.restart();
    again.setOnline(false);
    await again.goods.boot.ready();
    await settle();
    expect(again.goods.inventory.getOwned(id)).toMatchObject({ meta: { wear: 1, line: 'Hm.' }, inUse: 'pouch' });
    expect(again.goods.inventory.getOwned(id)?.meta).not.toHaveProperty('from');
    again.setOnline(true);
    await settle();
    expect(w.b.goods.inventory.getOwned(id)).toEqual(again.goods.inventory.getOwned(id));
    expect(w.b.goods.inventory.getOwned(id)).toMatchObject({ meta: { wear: 1, line: 'Hm.' }, inUse: 'pouch' });
    expect(w.a.storage.has(GRANTS_KEY)).toBe(false);
  });
  it('is one thing even when the answer got lost', async () => {
    const w = createWorld();
    await both(w);
    vi.useFakeTimers();
    try {
      w.hooks.afterWrite = noAnswer;
      expect((await w.a.goods.inventory.grantItem('keep-echo-shell', loot)).fresh).toBe(true);
      w.hooks = {};
      await vi.advanceTimersByTimeAsync(RETRY_MS);
      expect(of(w, 'keep-echo-shell')).toHaveLength(1);
      expect(w.a.storage.has(GRANTS_KEY)).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it('does not keep the caller waiting on a slow line', async () => {
    const w = createWorld();
    await both(w);
    const { set } = w.a.deps.db;
    let go = (): void => undefined;
    w.a.deps.db.set = (async (...args: Parameters<typeof set>) => { await new Promise<void>((r) => { go = r; }); return set(...args); }) as typeof set;
    vi.useFakeTimers();
    try {
      const got = w.a.goods.inventory.grantItem('keep-echo-shell', loot);
      await vi.advanceTimersByTimeAsync(ANSWER_MS);
      expect(await got).toMatchObject({ fresh: true });
      expect(w.a.goods.inventory.owns('keep-echo-shell')).toBe(true);
      go();
      await vi.advanceTimersByTimeAsync(0);
      expect(of(w, 'keep-echo-shell')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
  it('stays with me until it is confirmed: it cannot be wrapped before', async () => {
    const w = createWorld();
    await both(w);
    w.a.setOnline(false);
    const { id } = await w.a.goods.inventory.grantItem('keep-echo-shell', loot);
    const send = () => w.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: [id], deliver: 'now' });
    await expect(send()).rejects.toMatchObject({ code: 'not-yours' });
    w.a.setOnline(true);
    await settle();
    expect(await send()).toMatchObject({ state: 'sent' });
  });
  it('leaves another account on the same phone alone', async () => {
    const w = createWorld();
    await both(w);
    w.a.setOnline(false);
    await w.a.goods.inventory.grantItem('keep-echo-shell', loot);
    w.b.storage.set(GRANTS_KEY, w.a.storage.get(GRANTS_KEY)!);
    const b = w.b.restart();
    await b.goods.boot.ready();
    await settle();
    expect(b.goods.inventory.owns('keep-echo-shell')).toBe(false);
    expect(of(w, 'keep-echo-shell')).toHaveLength(0);
    expect(w.b.storage.has(GRANTS_KEY)).toBe(true);
  });
  it('does not trip over a purchase of the same thing', async () => {
    const w = createWorld();
    await both(w);
    w.hooks.beforeSpend = async () => { await w.extra('a').goods.inventory.grantItem('hat-limpet', { to: 'memberA', via: 'voyage' }); };
    expect((await w.a.goods.purchases.purchase('hat-limpet')).ok).toBe(true);
    expect(of(w, 'hat-limpet').map((o) => [o.id, Boolean(o.data.paid)])).toEqual([['g.memberA.hat-limpet', true], ['g.memberA.hat-limpet-2', false]]);
  });
});

describe('a claim without an answer', () => {
  it('is taken away again, and the thing can be bought', async () => {
    const w = createWorld();
    await both(w);
    vi.useFakeTimers();
    try {
      w.hooks.afterWrite = noAnswer;
      const refresh = w.a.deps.db.refresh;
      w.a.deps.db.refresh = async () => false;
      expect(await w.a.goods.purchases.purchase('hat-limpet')).toEqual({ ok: false, reason: 'offline' });
      expect(of(w, 'hat-limpet')).toHaveLength(1);
      expect(w.a.storage.has(PENDING_KEY)).toBe(true);
      w.hooks = {};
      w.a.deps.db.refresh = refresh;
      await vi.advanceTimersByTimeAsync(RETRY_MS);
      expect(of(w, 'hat-limpet')).toHaveLength(0);
      expect(w.a.storage.has(PENDING_KEY)).toBe(false);
      expect((await w.a.goods.purchases.purchase('hat-limpet')).ok).toBe(true);
      expect(w.wallet.shells).toBe(955);
    } finally {
      vi.useRealTimers();
    }
  });
  it('from my partner does not shut a thing away for good, and the money comes back', async () => {
    const w = createWorld();
    await both(w);
    w.wallet.pearls -= 8;
    w.paid.set('k', { shells: 0, pearls: 8, back: false });
    const id = 'g.raft.duo-tandem-float';
    await w.b.deps.db.set(COLL.owned, id, { itemId: 'duo-tandem-float', owner: 'raft', acquiredAt: 1, via: 'pearl-shelf', payKey: 'k', hold: { by: 'memberB', at: w.clock.now } });
    w.b.storage.set(PENDING_KEY, JSON.stringify({ ids: [id], phase: 'spent', at: w.clock.now, by: 'memberB', payKey: 'k' }));
    vi.useFakeTimers();
    try {
      const early = w.a.goods.purchases.purchase('duo-tandem-float');
      await vi.advanceTimersByTimeAsync(10_000);
      expect(await early).toEqual({ ok: false, reason: 'offline' }); // it may still be on its way
    } finally {
      vi.useRealTimers();
    }
    expect(w.wallet.pearls).toBe(42);
    w.clock.now += 11 * 60_000;
    expect((await w.a.goods.purchases.purchase('duo-tandem-float')).ok).toBe(true);
    expect(w.wallet.pearls).toBe(42); // eight back, eight spent
    // the phone it was left on finds nothing to finish, and does not touch the new one
    await w.b.restart().goods.boot.ready();
    expect(of(w, 'duo-tandem-float')).toHaveLength(1);
    expect(w.paid.get('k')?.back).toBe(true);
    expect(w.wallet.pearls).toBe(42);
  });
  it('says owned only once the other purchase is through', async () => {
    const w = createWorld();
    await both(w);
    let pay = (): void => undefined;
    w.hooks.beforeSpend = () => new Promise<void>((r) => { pay = r; });
    const first = w.b.goods.purchases.purchase('duo-raft-knot');
    await settle();
    const second = w.a.goods.purchases.purchase('duo-raft-knot');
    await settle();
    pay();
    expect((await first).ok).toBe(true);
    expect(await second).toEqual({ ok: false, reason: 'owned' });
    expect(w.spends).toHaveLength(1);
  });
  it('is finished later when the signal went right after paying', async () => {
    const w = createWorld();
    await both(w);
    w.hooks.afterSpend = () => w.a.setOnline(false);
    expect((await w.a.goods.purchases.purchase('hat-limpet')).ok).toBe(true);
    expect(JSON.parse(w.a.storage.get(PENDING_KEY)!)).toMatchObject({ phase: 'spent' });
    w.hooks = {};
    w.a.setOnline(true);
    await settle();
    expect(w.b.goods.inventory.getOwned('g.memberA.hat-limpet')).toBeTruthy();
    expect(w.wallet.shells).toBe(955);
    expect(w.a.storage.has(PENDING_KEY)).toBe(false);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SPEND } from '../config';
import { createFakeRaft, type FakeRaft } from '../testing/fakeDocs';
import { boot, type App } from '../testing/phone';
import type { LedgerEntry } from '../types';
import type { PurseLine } from '../workers';

// Each test boots fresh phones, modules and all; on a busy machine that alone can take longer than the defaults allow.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

const M = 'pet-shop';
const LEDGER = 'meta-economy.ledger';
const item = { currency: 'shells', amount: 60, itemRef: 'pet-shop:hammock', moduleId: M, label: 'kelp hammock' } as const;
let raft: FakeRaft;
let a: App;
let b: App;

async function fund(shells: number, pearls = 0): Promise<void> {
  await a.services.rewards.grant({ feature: 'test', reason: 'test', shells, pearls, xp: 0, key: 'fund', uncapped: true });
  await raft.settle();
}
const okId = (result: { ok: boolean; ledgerId?: string }): string => {
  expect(result.ok).toBe(true);
  return result.ledgerId!;
};

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  raft = createFakeRaft();
  a = await boot(raft.phoneA);
  b = await boot(raft.phoneB);
  await fund(100, 30);
});

describe('spending', () => {
  it('takes the price, and says when the purse holds less', async () => {
    expect((await a.rewards.spend(item)).ok).toBe(true);
    expect(await a.rewards.spend(item)).toEqual({ ok: false, reason: 'insufficient' });
    await raft.settle();
    expect(b.purse().shells).toBe(40);
    expect(raft.all<LedgerEntry>(LEDGER).map((d) => d.data.state).sort()).toEqual(['done', 'void']);
  });
  it('lets only one of two purchases at the same moment through', async () => {
    const results = await Promise.all([a.rewards.spend(item), b.rewards.spend(item)]);
    expect(results.map((r) => r.ok).sort()).toEqual([false, true]);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, reason: 'insufficient' });
    await raft.settle();
    expect(a.purse().shells).toBe(40);
  });
  it('needs a connection', async () => {
    a.offline();
    expect(await a.rewards.spend(item)).toEqual({ ok: false, reason: 'offline' });
    expect(raft.phoneA.all(LEDGER)).toEqual([]);
  });
  it('refuses nonsense while developing', async () => {
    await expect(a.rewards.spend({ ...item, amount: 0 })).rejects.toThrow('not a price');
    await expect(a.rewards.spend({ ...item, amount: 5001 })).rejects.toThrow('not a price');
    await expect(a.rewards.spend({ ...item, currency: 'pearls', amount: 5, giftTo: 'memberB' })).rejects.toThrow('cannot be a gift');
  });
  it('hides a gift from the partner, down to the wording of the purse', async () => {
    await a.rewards.spend({ ...item, giftTo: 'memberB', note: 'for your birthday' });
    await raft.settle();
    expect(raft.phoneB.all(LEDGER)).toEqual([]);
    expect(raft.phoneA.all(LEDGER)).toHaveLength(1);
    expect(b.purse().shells).toBe(40);
    const seenByB = JSON.stringify(raft.phoneB.all('core.wallet')) + JSON.stringify(raft.phoneB.all('core.ledger.2026-12'));
    expect(seenByB).not.toMatch(/hammock|birthday/);
  });
});

describe('an answer that never came', () => {
  /** The lines as useLedger() from the services gives them. */
  const lines = (app: App) => app.phone.all<Omit<PurseLine, 'id'>>('core.ledger.2026-12').map(({ id, data }) => ({ ...data, id }));
  it('is found in the purse ledger and finished', async () => {
    raft.phoneA.loseNextAnswer();
    expect(await a.rewards.spend(item)).toEqual({ ok: false, reason: 'offline' });
    await raft.settle();
    const entry = raft.phoneA.all<LedgerEntry>(LEDGER)[0]!.data;
    expect(entry.state).toBe('pending');
    expect(a.purse().shells).toBe(40);
    expect(a.workers.unanswered()).toHaveLength(0); // too early to judge
    raft.advance(SPEND.pendingStaleMs + 1000);
    expect(a.workers.unanswered()).toHaveLength(1);
    await a.workers.resolveUnanswered(lines(a));
    await raft.settle();
    expect(raft.data<LedgerEntry>(LEDGER, entry.id)!.state).toBe('done');
    expect(a.purse().shells).toBe(40);
  });
  it('is called off when the purse has no line for it', async () => {
    raft.write(LEDGER, 'ghost', { id: 'ghost', at: raft.now(), by: 'memberA', device: 'd', kind: 'spend', ...item, state: 'pending', undoUntil: raft.now() + 1 });
    raft.advance(SPEND.pendingStaleMs + 1000);
    await a.workers.resolveUnanswered([{ id: 'l1', kind: 'spend', by: 'memberB', feature: M, reason: 'kelp hammock', at: raft.now(), shells: -60, pearls: 0 }]);
    await raft.settle();
    expect(raft.data<LedgerEntry>(LEDGER, 'ghost')!.state).toBe('void');
  });
  it('does not take another purchase for its own', async () => {
    const bought = raft.now();
    okId(await a.rewards.spend(item));
    await raft.settle();
    raft.write(LEDGER, 'ghost', { id: 'ghost', at: bought + 5000, by: 'memberA', device: 'd', kind: 'spend', ...item, state: 'pending', undoUntil: bought });
    raft.advance(SPEND.pendingStaleMs + 9000);
    await a.workers.resolveUnanswered([{ id: 'l1', kind: 'spend', by: 'memberA', feature: M, reason: 'kelp hammock', at: bought, shells: -60, pearls: 0 }]);
    await raft.settle();
    expect(raft.data<LedgerEntry>(LEDGER, 'ghost')!.state).toBe('void');
  });
});

describe('trying again after a lost answer', () => {
  const pearls = { currency: 'pearls', amount: 5, itemRef: 'x:1', moduleId: M, label: 'matching scarves' } as const;
  it('pays once, whether or not the first try had arrived', async () => {
    raft.phoneA.loseNextAnswer();
    expect(await a.rewards.spend(item)).toEqual({ ok: false, reason: 'offline' });
    await raft.settle();
    expect(a.purse().shells).toBe(40);
    raft.advance(3000);
    const id = okId(await a.rewards.spend(item));
    await raft.settle();
    expect(a.purse().shells).toBe(40);
    expect(raft.all<LedgerEntry>(LEDGER).map((d) => [d.id, d.data.state])).toEqual([[id, 'done']]);
    expect(raft.data<LedgerEntry>(LEDGER, id)!.undoUntil).toBe(raft.now() + SPEND.undoMs);
    expect(await a.rewards.undoSpend(id)).toBe(true);
    await raft.settle();
    expect(a.purse().shells).toBe(100);
  });
  it('works for a gift and keeps it private, with the words of the second try', async () => {
    raft.phoneA.loseNextAnswer();
    await a.rewards.spend({ ...item, giftTo: 'memberB', note: 'first' });
    await raft.settle();
    const id = okId(await a.rewards.spend({ ...item, giftTo: 'memberB', note: 'second' }));
    await raft.settle();
    expect(raft.all(LEDGER)).toEqual([expect.objectContaining({ id, private: true, data: expect.objectContaining({ note: 'second', state: 'done' }) })]);
    expect(b.purse().shells).toBe(40);
  });
  it('is a purchase of its own for anything else, and after an answer', async () => {
    raft.phoneA.loseNextAnswer();
    await a.rewards.spend(pearls);
    await raft.settle();
    okId(await a.rewards.spend({ ...pearls, itemRef: 'x:2' }));
    okId(await a.rewards.spend(pearls));
    okId(await a.rewards.spend(pearls)); // the last one was answered, so this is a second pair
    await raft.settle();
    expect(a.purse().pearls).toBe(15);
  });
  it('two taps in one moment are still two purchases', async () => {
    const both = await Promise.all([a.rewards.spend(pearls), a.rewards.spend(pearls)]);
    expect(new Set(both.map(okId)).size).toBe(2);
    await raft.settle();
    expect(a.purse().pearls).toBe(20);
  });
  it('lights one lantern', async () => {
    await a.services.rewards.grant({ feature: 'test', reason: 'test', shells: 1000, pearls: 0, xp: 0, key: 'more', uncapped: true });
    raft.phoneA.loseNextAnswer();
    expect((await a.rewards.lightLantern({ line: 'x' })).ok).toBe(false);
    await raft.settle();
    expect((await a.rewards.lightLantern({ line: 'x' })).ok).toBe(true);
    await raft.settle();
    expect(raft.all('meta-economy.lanterns')).toHaveLength(1);
    expect(a.purse().shells).toBe(600);
  });
  it('is recognised in the purse ledger however late the second try was', async () => {
    raft.write(LEDGER, 'late', { id: 'late', at: raft.now(), by: 'memberA', device: a.store.deviceId(), kind: 'spend', ...item, state: 'pending', undoUntil: raft.now() });
    raft.advance(5 * 60_000);
    raft.phoneA.loseNextAnswer();
    expect(await a.rewards.spend(item)).toEqual({ ok: false, reason: 'offline' });
    await raft.settle();
    expect(a.workers.unanswered()).toEqual([]);
    raft.advance(SPEND.pendingStaleMs + 1000);
    await a.workers.resolveUnanswered(raft.phoneA.all<Omit<PurseLine, 'id'>>('core.ledger.2026-12').map(({ id, data }) => ({ ...data, id })));
    await raft.settle();
    expect(raft.data<LedgerEntry>(LEDGER, 'late')!.state).toBe('done');
    expect(a.purse().shells).toBe(40);
  });
});

describe('an undo whose answer got lost', () => {
  it('succeeds when the server says so after all', async () => {
    const heard = vi.fn();
    a.rewards.on('undo', heard);
    const id = okId(await a.rewards.spend(item));
    raft.phoneA.loseNextAnswer();
    expect(await a.rewards.undoSpend(id)).toBe(true);
    await raft.settle();
    expect(a.purse().shells).toBe(100);
    expect(heard).toHaveBeenCalledTimes(1);
  });
  it('is finished later in every part: the lantern goes out, and the features hear of it', async () => {
    await a.services.rewards.grant({ feature: 'test', reason: 'test', shells: 500, pearls: 0, xp: 0, key: 'more', uncapped: true });
    const heard = vi.fn();
    a.rewards.on('undo', heard);
    const { lanternId } = await a.rewards.lightLantern({ line: 'x' });
    await raft.settle();
    raft.phoneA.loseNextAnswer({ deaf: true });
    expect(await a.rewards.undoSpend(lanternId!)).toBe(false);
    expect(heard).not.toHaveBeenCalled();
    raft.phoneA.hearAgain();
    raft.advance(11_000);
    await a.workers.run('repair');
    await a.workers.run('repair');
    await raft.settle();
    expect(raft.data('meta-economy.lanterns', lanternId!)).toMatchObject({ undone: true });
    expect(a.purse().shells).toBe(600);
    expect(heard).toHaveBeenCalledTimes(1);
  });
  it('never shows the refund twice, not even for a moment, on a page that was opened again', async () => {
    const id = okId(await a.rewards.spend(item));
    expect(await a.rewards.undoSpend(id)).toBe(true);
    await raft.settle();
    raft.write(LEDGER, id, { refunded: null }, 'memberA'); // paid back, but closed before it was noted
    await raft.settle();
    // A fresh page has not read the wallet service's claims until somebody asks for them.
    const { db } = raft.phoneA.sdk;
    const { get, refresh } = db;
    let read = false;
    db.get = ((coll: string, key: string) => (coll === 'core.grants' && !read ? undefined : get.call(db, coll, key))) as typeof db.get;
    db.refresh = async (coll) => {
      const answered = await refresh.call(db, coll);
      if (coll === 'core.grants') read = answered;
      return answered;
    };
    let most = 0;
    db.subscribe('core.wallet', () => void (most = Math.max(most, a.purse().shells)));
    raft.advance(11_000);
    await a.workers.run('repair');
    await raft.settle();
    expect(raft.data<LedgerEntry>(LEDGER, id)!.refunded).toBe(true);
    expect(a.purse().shells).toBe(100);
    expect(most).toBeLessThanOrEqual(100);
  });
  it('says "offline", not "too late", when nobody answers', async () => {
    const id = okId(await a.rewards.spend(item));
    await raft.settle();
    raft.phoneA.loseNextAnswer({ deaf: true });
    expect(await a.spending.takeBack(id)).toBe('offline');
    raft.phoneA.hearAgain();
    expect(await a.spending.takeBack(id)).toBe('already'); // "Try again" after the first try did arrive
    const other = okId(await a.rewards.spend({ ...item, amount: 10 }));
    raft.advance(SPEND.undoMs + 1);
    expect(await a.spending.takeBack(other)).toBe('late');
  });
});

describe('sealing a gift', () => {
  it('works from the phone of the one who opened it', async () => {
    const id = okId(await a.rewards.spend({ ...item, giftTo: 'memberB' }));
    await raft.settle();
    await b.rewards.sealSpend(id);
    await raft.settle();
    expect(await a.rewards.undoSpend(id)).toBe(false);
    expect(a.purse().shells).toBe(40);
    raft.advance(36 * 86_400_000);
    await a.workers.sweep(true);
    await raft.settle();
    expect(raft.all('meta-economy.seals')).toEqual([]);
  });
});

describe('undo', () => {
  it('refunds once, also for a double tap, and tells the feature', async () => {
    const heard = vi.fn();
    a.rewards.on('undo', heard);
    const id = okId(await a.rewards.spend(item));
    const both = await Promise.all([a.rewards.undoSpend(id), a.rewards.undoSpend(id)]);
    expect(both.sort()).toEqual([false, true]);
    await raft.settle();
    expect(a.purse().shells).toBe(100);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(await a.rewards.undoSpend(id)).toBe(false);
  });
  it('is over after ten minutes, when sealed, and for anybody else', async () => {
    const id = okId(await a.rewards.spend({ ...item, amount: 10 }));
    await raft.settle();
    expect(await b.rewards.undoSpend(id)).toBe(false);
    raft.advance(SPEND.undoMs + 1);
    expect(await a.rewards.undoSpend(id)).toBe(false);
    const sealed = okId(await a.rewards.spend({ ...item, amount: 10 }));
    await a.rewards.sealSpend(sealed);
    expect(await a.rewards.undoSpend(sealed)).toBe(false);
    await raft.settle();
    expect(a.purse().shells).toBe(80);
  });
  it('finishes a refund that was cut off', async () => {
    const id = okId(await a.rewards.spend(item));
    await raft.settle();
    raft.write(LEDGER, id, { undoneAt: raft.now() });
    raft.advance(11_000);
    await a.workers.run('repair');
    await a.workers.run('repair');
    await raft.settle();
    expect(a.purse().shells).toBe(100);
  });
  it('keeps an undone Pearl purchase out of the feed', async () => {
    const posts: string[] = [];
    a.ports.configureRewards({ feed: { post: async (p) => void posts.push(p.line) } });
    const pearls = { currency: 'pearls', amount: 5, itemRef: 'x:1', moduleId: M, label: 'matching scarves' } as const;
    const undone = okId(await a.rewards.spend(pearls));
    okId(await a.rewards.spend({ ...pearls, label: 'driftwood arch' }));
    await a.workers.run('feed');
    expect(posts).toEqual([]);
    await a.rewards.undoSpend(undone);
    raft.advance(SPEND.undoMs + 1);
    await a.workers.run('feed');
    await a.workers.run('feed');
    expect(posts).toHaveLength(1);
    expect(posts[0]).toContain('driftwood arch');
  });
});

describe('treat pouches', () => {
  it('leave the purse and come back when opened, once', async () => {
    const id = okId(await a.rewards.giftShells({ amount: 25, note: 'for the bakery' }));
    await raft.settle();
    expect(b.purse().shells).toBe(75);
    expect(await a.rewards.openGift(id)).toMatchObject({ ok: false });
    expect(await b.rewards.openGift(id)).toEqual({ ok: true, amount: 25, note: 'for the bakery' });
    expect(await b.rewards.openGift(id)).toEqual({ ok: false, amount: 25, note: 'for the bakery', reason: 'already-open' });
    await raft.settle();
    expect(a.purse().shells).toBe(100);
    expect(await a.rewards.undoSpend(id)).toBe(false);
  });
  it('say why they stayed closed', async () => {
    const id = okId(await a.rewards.giftShells({ amount: 25 }));
    await raft.settle();
    raft.phoneB.loseNextAnswer({ deaf: true });
    expect(await b.rewards.openGift(id)).toEqual({ ok: false, amount: 0, reason: 'offline' });
    const other = okId(await a.rewards.giftShells({ amount: 10 }));
    raft.phoneB.hearAgain();
    await a.rewards.undoSpend(other);
    await raft.settle();
    expect(await b.rewards.openGift(other)).toEqual({ ok: false, amount: 0, reason: 'taken-back' });
    b.offline();
    expect(await b.rewards.openGift(id)).toMatchObject({ reason: 'offline' });
  });
  it('open once when the answer got lost', async () => {
    const id = okId(await a.rewards.giftShells({ amount: 25, note: 'n' }));
    await raft.settle();
    raft.phoneB.loseNextAnswer();
    expect(await b.rewards.openGift(id)).toEqual({ ok: true, amount: 25, note: 'n' });
    await raft.settle();
    expect(a.purse().shells).toBe(100);
  });
  it('have exactly one ending when opening races undo', async () => {
    const id = okId(await a.rewards.giftShells({ amount: 50 }));
    await raft.settle();
    const [opened, undone] = await Promise.all([b.rewards.openGift(id), a.rewards.undoSpend(id)]);
    expect([opened.ok, undone].filter(Boolean)).toHaveLength(1);
    await raft.settle();
    raft.advance(11_000);
    await Promise.all([a.workers.run('repair'), b.workers.run('repair')]);
    await raft.settle();
    expect(a.purse().shells).toBe(100);
  });
});

describe('lanterns', () => {
  it('cost 500, keep their words, and can be edited by whoever lit them', async () => {
    await a.services.rewards.grant({ feature: 'test', reason: 'test', shells: 500, pearls: 0, xp: 0, key: 'more', uncapped: true });
    const lit = await a.rewards.lightLantern({ line: '  for the  rain  ' });
    expect(lit.ok).toBe(true);
    await raft.settle();
    expect(raft.data('meta-economy.lanterns', lit.lanternId!)).toMatchObject({ line: 'for the rain' });
    expect(a.purse().shells).toBe(100);
    expect(await b.rewards.editLantern(lit.lanternId!, 'mine')).toBe(false);
    expect(await a.rewards.editLantern(lit.lanternId!, 'for the snow')).toBe(true);
    expect(await a.rewards.undoSpend(lit.lanternId!)).toBe(true);
    await raft.settle();
    expect(raft.data('meta-economy.lanterns', lit.lanternId!)).toMatchObject({ undone: true, line: 'for the snow' });
    expect(a.purse().shells).toBe(600);
  });
});

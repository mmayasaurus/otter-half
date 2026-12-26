import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testkit')).sdk);

import { safeId } from './ids';
import { levelFor, xpForLevel } from './levels';
import { rewards } from './rewards';
import type { RewardEvent } from './rewards';
import { OfflineError, fake } from './testkit';

const DAY = 86_400_000;
const wallet = () => fake.data<{ shells?: number; pearls?: number; xp?: number }>('core.wallet', 'wallet') ?? {};
const ledger = () => fake.all<any>('core.ledger.2026-12');

/** Let other calls run until a keyed grant is waiting for the server. */
async function untilBusy(): Promise<void> {
  for (let i = 0; i < 100 && !rewards.busy(); i++) await Promise.resolve();
  expect(rewards.busy()).toBe(true);
}

beforeEach(async () => {
  fake.reset();
  rewards.configure({ shellsPerFeaturePerDay: 60, shellsPerMemberPerDay: 400 });
  await rewards.flush();
});

describe('rewards.grant', () => {
  it('adds to the shared wallet with default xp', async () => {
    const r = await rewards.grant({ feature: 'word-daily', reason: 'Solved the daily', shells: 10, pearls: 1 });
    expect(r).toEqual({ shells: 10, pearls: 1, xp: 20, duplicate: false, capped: false, queued: false, levelUp: null });
    expect(wallet()).toMatchObject({ shells: 10, pearls: 1, xp: 20 });
  });

  it('is one wallet for both partners', async () => {
    await rewards.grant({ feature: 'word-daily', reason: 'r', shells: 10 });
    fake.signIn('B');
    await rewards.grant({ feature: 'word-daily', reason: 'r', shells: 7 });
    expect(wallet().shells).toBe(17);
    expect(rewards.wallet()).toEqual({ shells: 17, pearls: 0, xp: 17 });
  });

  it('caps Shells per feature per member per day and reports it', async () => {
    const got: number[] = [];
    for (let i = 0; i < 8; i++) got.push((await rewards.grant({ feature: 'arcade-hop', reason: 'Finished a run', shells: 9 })).shells);
    expect(got).toEqual([9, 9, 9, 9, 9, 9, 6, 0]);
    expect(wallet().shells).toBe(60);
    const last = await rewards.grant({ feature: 'arcade-hop', reason: 'Finished a run', shells: 9, pearls: 1 });
    expect(last).toMatchObject({ shells: 0, pearls: 1, xp: 10, capped: true });
    expect(rewards.remaining('arcade-hop')).toBe(0);
    expect(rewards.remaining('table-chess')).toBe(60);
    expect(rewards.remaining()).toBe(340);
  });

  it('caps each partner separately', async () => {
    await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 60 });
    fake.signIn('B');
    expect((await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 60 })).shells).toBe(60);
    expect(wallet().shells).toBe(120);
  });

  it('applies the member-wide daily cap across features', async () => {
    rewards.configure({ shellsPerMemberPerDay: 100 });
    await rewards.grant({ feature: 'a-one', reason: 'r', shells: 60 });
    const second = await rewards.grant({ feature: 'a-two', reason: 'r', shells: 60 });
    expect(second).toMatchObject({ shells: 40, capped: true });
    expect((await rewards.grant({ feature: 'a-three', reason: 'r', shells: 5 })).shells).toBe(0);
  });

  it('does not let grants fired in the same moment squeeze past the cap', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) => rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 10, key: `hop:${i}` })),
    );
    expect(results.reduce((sum, r) => sum + r.shells, 0)).toBe(60);
    expect(wallet().shells).toBe(60);
  });

  it('gives grants fired in the same moment all the room there is', async () => {
    const [a, b] = await Promise.all([
      rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 30, key: 'hop:a' }),
      rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 30, key: 'hop:b' }),
    ]);
    expect([a.shells, b.shells]).toEqual([30, 30]);
    expect(fake.data('core.caps', fake.A.id)).toMatchObject({ total: 60, f: { 'arcade-hop': 60 } });
  });

  it('is busy while the server has not answered a keyed grant', async () => {
    expect(rewards.busy()).toBe(false);
    const paid = rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5, key: 'hop:busy' });
    await untilBusy();
    expect(rewards.wallet().shells).toBe(5); // shown already …
    expect(wallet().shells ?? 0).toBe(0); // … but not on the server yet
    await paid;
    expect(rewards.busy()).toBe(false);
    expect(wallet().shells).toBe(5);
  });

  it('starts the caps afresh on the next local day', async () => {
    await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 60 });
    expect((await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5 })).shells).toBe(0);
    fake.advance(DAY);
    expect((await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5 })).shells).toBe(5);
    expect(fake.data('core.caps', fake.A.id)).toMatchObject({ total: 5 });
  });

  it('pays a key only once', async () => {
    const first = await rewards.grant({ feature: 'table-chess', reason: 'Won', shells: 10, key: 'table-chess:m1:win' });
    const again = await rewards.grant({ feature: 'table-chess', reason: 'Won', shells: 10, key: 'table-chess:m1:win' });
    expect(first.shells).toBe(10);
    expect(again).toMatchObject({ shells: 0, pearls: 0, xp: 0, duplicate: true });
    expect(wallet().shells).toBe(10);
  });

  it('pays a key only once when the same phone asks twice at once', async () => {
    const [a, b] = await Promise.all([
      rewards.grant({ feature: 'table-chess', reason: 'Won', shells: 10, key: 'k' }),
      rewards.grant({ feature: 'table-chess', reason: 'Won', shells: 10, key: 'k' }),
    ]);
    expect([a.duplicate, b.duplicate].sort()).toEqual([false, true]);
    expect(wallet().shells).toBe(10);
  });

  it('pays a key only once across both phones, even before the claim has synced', async () => {
    // The partner's phone has already claimed the key on the server; this phone has not heard yet.
    fake.partnerWrote('core.grants', safeId('us-ritual:2026-12-25:both'), { key: 'us-ritual:2026-12-25:both', by: fake.B.id });
    fake.partnerWrote('core.wallet', 'wallet', { shells: 0, pearls: 1, xp: 10 });
    fake.sync();
    fake.partnerWrote('core.grants', safeId('other'), { key: 'other', by: fake.B.id });
    const r = await rewards.grant({ feature: 'us-ritual', reason: 'Both checked in', pearls: 1, shells: 5, key: 'other' });
    expect(r).toMatchObject({ duplicate: true, shells: 0, pearls: 0 });
    expect(wallet()).toMatchObject({ shells: 0, pearls: 1, xp: 10 });
    // Nothing of the losing batch was applied: no cap used up, no ledger line.
    expect(fake.data('core.caps', fake.A.id)).toBeUndefined();
    expect(ledger()).toEqual([]);
  });

  it('treats a key the other phone paid as a duplicate once it has synced', async () => {
    await rewards.grant({ feature: 'us-ritual', reason: 'r', pearls: 1, key: 'together:1' });
    fake.signIn('B');
    expect((await rewards.grant({ feature: 'us-ritual', reason: 'r', pearls: 1, key: 'together:1' })).duplicate).toBe(true);
    expect(wallet().pearls).toBe(1);
  });

  it('uses up a key even when the caps left nothing to pay', async () => {
    await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 60 });
    const capped = await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5, key: 'hop:late' });
    expect(capped).toMatchObject({ shells: 0, capped: true, duplicate: false });
    fake.advance(DAY);
    expect((await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5, key: 'hop:late' })).duplicate).toBe(true);
  });

  it('lets a keyed milestone skip the caps, and ignores "uncapped" without a key', async () => {
    await rewards.grant({ feature: 'meta-bond', reason: 'r', shells: 60 });
    const bonus = await rewards.grant({ feature: 'meta-bond', reason: 'Bond level 5', shells: 50, key: 'bond:5', uncapped: true });
    expect(bonus).toMatchObject({ shells: 50, capped: false });
    const sneaky = await rewards.grant({ feature: 'meta-bond', reason: 'r', shells: 50, uncapped: true });
    expect(sneaky.shells).toBe(0);
    expect(wallet().shells).toBe(110);
    expect(fake.data('core.caps', fake.A.id)).toMatchObject({ total: 60 });
  });

  it('accepts explicit xp and reports level-ups', async () => {
    const events: RewardEvent[] = [];
    const off = rewards.onGranted((e) => events.push(e));
    const r = await rewards.grant({ feature: 'us-ritual', reason: 'First check-in', shells: 5, xp: xpForLevel(3) });
    expect(r.xp).toBe(xpForLevel(3));
    expect(r.levelUp).toEqual({ from: 1, to: 3 });
    expect(levelFor(wallet().xp ?? 0)).toBe(3);
    await rewards.grant({ feature: 'us-ritual', reason: 'tiny', shells: 1 });
    off();
    await rewards.grant({ feature: 'us-ritual', reason: 'unheard', shells: 1 });
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ feature: 'us-ritual', reason: 'First check-in', shells: 5, by: fake.A.id, levelUp: { from: 1, to: 3 } });
    expect(events[1].levelUp).toBeNull();
  });

  it('emits nothing and writes nothing for an empty or fully capped plain grant', async () => {
    const events: RewardEvent[] = [];
    rewards.onGranted((e) => events.push(e));
    const before = fake.batchCount();
    expect(await rewards.grant({ feature: 'x-y', reason: 'nothing' })).toMatchObject({ shells: 0, capped: false });
    expect(await rewards.grant({ feature: 'x-y', reason: 'junk', shells: -5, pearls: Number.NaN })).toMatchObject({ shells: 0, pearls: 0 });
    expect(fake.batchCount()).toBe(before);
    expect(events).toEqual([]);
  });

  it('passes "quiet" on to the event, for direct and for held grants, and pays the same', async () => {
    const events: { quiet?: boolean; shells: number }[] = [];
    const off = rewards.onGranted((e) => events.push(e));
    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 3, quiet: true });
    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 4, key: 'quiet:1', quiet: true });
    fake.setOnline(false);
    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 5, key: 'quiet:2', quiet: true });
    fake.setOnline(true);
    await rewards.flush();
    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 6 });
    expect(events.map((e) => [e.shells, e.quiet])).toEqual([[3, true], [4, true], [5, true], [6, undefined]]);
    off();
  });

  it('works offline without a key', async () => {
    fake.setOnline(false);
    const r = await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5 });
    expect(r).toMatchObject({ shells: 5, queued: false });
    expect(wallet().shells).toBe(5);
  });

  it('holds a keyed grant made offline and pays it once the connection is back', async () => {
    const events: RewardEvent[] = [];
    rewards.onGranted((e) => events.push(e));
    fake.setOnline(false);
    const r = await rewards.grant({ feature: 'word-daily', reason: 'Solved offline', shells: 10, key: 'word-daily:2026-12-25' });
    expect(r).toMatchObject({ shells: 10, queued: true, duplicate: false });
    expect(wallet().shells ?? 0).toBe(0);
    expect(events).toEqual([]);
    // Asking again while it is held does not queue it twice.
    expect((await rewards.grant({ feature: 'word-daily', reason: 'Solved offline', shells: 10, key: 'word-daily:2026-12-25' })).duplicate).toBe(true);
    await rewards.flush(); // still offline: stays held
    expect(wallet().shells ?? 0).toBe(0);
    fake.setOnline(true);
    await rewards.flush();
    expect(wallet().shells).toBe(10);
    expect(events).toHaveLength(1);
    await rewards.flush();
    expect(wallet().shells).toBe(10);
  });

  it('pays held grants by itself when the session comes back', async () => {
    fake.setOnline(false);
    await rewards.grant({ feature: 'word-daily', reason: 'Solved offline', shells: 10, key: 'word-daily:later' });
    fake.setOnline(true);
    fake.signIn('A'); // the app starts and the session is ready
    await vi.waitFor(() => expect(wallet().shells).toBe(10));
  });

  it('drops a held grant if the partner was paid for the same key in the meantime', async () => {
    fake.setOnline(false);
    await rewards.grant({ feature: 'us-ritual', reason: 'r', pearls: 1, key: 'together:9' });
    fake.partnerWrote('core.grants', safeId('together:9'), { key: 'together:9', by: fake.B.id });
    fake.setOnline(true);
    await rewards.flush();
    expect(wallet().pearls ?? 0).toBe(0);
  });

  it('needs a feature and a signed-in member', async () => {
    await expect(rewards.grant({ feature: '', reason: 'r', shells: 1 })).rejects.toThrow(/feature/);
    fake.signOut();
    await expect(rewards.grant({ feature: 'a-b', reason: 'r', shells: 1 })).rejects.toThrow(/signed-in/);
  });
});

describe('ledger', () => {
  it('sums same-day grants with the same feature and reason into one line', async () => {
    await rewards.grant({ feature: 'arcade-hop', reason: 'Finished a run', shells: 5 });
    await rewards.grant({ feature: 'arcade-hop', reason: 'Finished a run', shells: 5 });
    await rewards.grant({ feature: 'arcade-hop', reason: 'New best', shells: 5, pearls: 1 });
    const lines = ledger().map((l) => l.data);
    expect(lines).toHaveLength(2);
    expect(lines.find((l) => l.reason === 'Finished a run')).toMatchObject({
      kind: 'grant',
      by: fake.A.id,
      feature: 'arcade-hop',
      day: '2026-12-25',
      shells: 10,
      xp: 10,
      n: 2,
    });
    expect(lines.find((l) => l.reason === 'New best')).toMatchObject({ shells: 5, pearls: 1, xp: 15, n: 1 });
  });

  it('keeps each partner and each month apart', async () => {
    await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5 });
    fake.signIn('B');
    await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5 });
    expect(ledger()).toHaveLength(2);
    fake.advance(10 * DAY);
    await rewards.grant({ feature: 'arcade-hop', reason: 'r', shells: 5 });
    expect(fake.all('core.ledger.2027-01')).toHaveLength(1);
  });
});

describe('rewards.spend', () => {
  beforeEach(async () => {
    await rewards.grant({ feature: 'seed-fund', reason: 'seed', shells: 60, pearls: 3 });
    await rewards.grant({ feature: 'seed-more', reason: 'seed', shells: 40 });
  });

  it('takes the price out and writes a ledger line', async () => {
    const spent: unknown[] = [];
    rewards.onSpent((e) => spent.push(e));
    expect(await rewards.spend({ feature: 'pet-shop', reason: 'Striped scarf', shells: 30, pearls: 1 })).toBe(true);
    expect(wallet()).toMatchObject({ shells: 70, pearls: 2, xp: 130 });
    expect(ledger().map((l) => l.data).find((l) => l.kind === 'spend')).toMatchObject({
      by: fake.A.id,
      feature: 'pet-shop',
      reason: 'Striped scarf',
      shells: -30,
      pearls: -1,
      n: 1,
    });
    expect(spent).toHaveLength(1);
  });

  it('counts earnings that are still on their way before deciding', async () => {
    const earning = rewards.grant({ feature: 'word-daily', reason: 'r', shells: 20, key: 'late-earning' });
    await untilBusy();
    const buying = rewards.spend({ feature: 'pet-shop', reason: 'Boat', shells: 120 });
    expect((await earning).shells).toBe(20);
    expect(await buying).toBe(true);
    expect(wallet().shells).toBe(0);
  });

  it('refuses what the couple cannot afford and takes nothing', async () => {
    expect(await rewards.spend({ feature: 'pet-shop', reason: 'Lighthouse', shells: 101 })).toBe(false);
    expect(await rewards.spend({ feature: 'pet-shop', reason: 'Pearl thing', shells: 1, pearls: 4 })).toBe(false);
    expect(wallet()).toMatchObject({ shells: 100, pearls: 3 });
    expect(rewards.canAfford({ shells: 100, pearls: 3 })).toBe(true);
    expect(rewards.canAfford({ shells: 101 })).toBe(false);
  });

  it('can spend the wallet down to exactly zero', async () => {
    expect(await rewards.spend({ feature: 'pet-shop', reason: 'All of it', shells: 100, pearls: 3 })).toBe(true);
    expect(wallet()).toMatchObject({ shells: 0, pearls: 0 });
  });

  it('never overspends when two purchases race', async () => {
    const results = await Promise.all([
      rewards.spend({ feature: 'pet-shop', reason: 'Hat', shells: 60 }),
      rewards.spend({ feature: 'pet-shop', reason: 'Boat', shells: 60 }),
    ]);
    expect(results.sort()).toEqual([false, true]);
    expect(wallet().shells).toBe(40);
  });

  it('re-checks the balance when the partner spends first', async () => {
    fake.onNextCas(() => fake.partnerWrote('core.wallet', 'wallet', { shells: 10, pearls: 3, xp: 130 }));
    expect(await rewards.spend({ feature: 'pet-shop', reason: 'Hat', shells: 60 })).toBe(false);
    expect(wallet().shells).toBe(10);
  });

  it('retries and succeeds when the wallet only grew in the meantime', async () => {
    fake.onNextCas(() => fake.partnerWrote('core.wallet', 'wallet', { shells: 105, pearls: 3, xp: 135 }));
    expect(await rewards.spend({ feature: 'pet-shop', reason: 'Hat', shells: 60 })).toBe(true);
    expect(wallet().shells).toBe(45);
  });

  it('needs a connection', async () => {
    fake.setOnline(false);
    await expect(rewards.spend({ feature: 'pet-shop', reason: 'Hat', shells: 10 })).rejects.toBeInstanceOf(OfflineError);
    expect(wallet().shells).toBe(100);
  });

  it('treats a free purchase as fine and an empty wallet as unaffordable', async () => {
    expect(await rewards.spend({ feature: 'pet-shop', reason: 'Free sticker' })).toBe(true);
    fake.reset();
    expect(await rewards.spend({ feature: 'pet-shop', reason: 'Hat', shells: 1 })).toBe(false);
  });
});

describe('keyed spends, refunds and revoked grants', () => {
  beforeEach(async () => {
    await rewards.grant({ feature: 'seed-fund', reason: 'seed', shells: 60, pearls: 3, key: 'seed', uncapped: true });
  });
  const boat = { feature: 'pet-shop', reason: 'Boat', shells: 40, pearls: 1, key: 'pet-shop:boat-1' };

  it('takes a keyed price once, however often and wherever it is asked for', async () => {
    expect(await rewards.spend(boat)).toBe(true);
    expect(await rewards.spend(boat)).toBe(true); // 20 Shells left, less than the price: still paid
    fake.signIn('B');
    expect(await rewards.spend(boat)).toBe(true);
    expect(wallet()).toMatchObject({ shells: 20, pearls: 2 });
    expect(ledger().filter((l) => l.data.kind === 'spend')).toHaveLength(1);
  });

  it('takes it once when asked twice at the same moment', async () => {
    expect(await Promise.all([rewards.spend(boat), rewards.spend(boat)])).toEqual([true, true]);
    expect(wallet()).toMatchObject({ shells: 20, pearls: 2 });
  });

  it('refunds once, without XP or caps, and does not hand the thing over again', async () => {
    const events: unknown[] = [];
    const off = rewards.onGranted((e) => events.push(e));
    await rewards.spend(boat);
    const { xp } = wallet();
    const room = rewards.remaining();
    expect(await Promise.all([rewards.refund(boat.key), rewards.refund(boat.key)])).toEqual([true, false]);
    expect(await rewards.refund(boat.key)).toBe(false);
    expect(wallet()).toMatchObject({ shells: 60, pearls: 3, xp });
    expect(rewards.remaining()).toBe(room);
    expect(events).toEqual([]);
    expect(await rewards.spend(boat)).toBe(false); // the key was given back: buying again needs a new one
    expect(await rewards.refund('never-bought')).toBe(false);
    off();
  });

  it('finds a receipt whose answer got lost: spend is still paid, refund and revoke still work', async () => {
    await rewards.spend({ ...boat, shells: 60 }); // more than half the purse, so a second charge could not be paid
    fake.forget('core.spends');
    expect(await rewards.spend({ ...boat, shells: 60 })).toBe(true);
    expect(wallet().shells).toBe(0);
    fake.forget('core.spends');
    expect(await rewards.refund(boat.key)).toBe(true);
    expect(wallet().shells).toBe(60);

    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 10, key: 'care:lost' });
    fake.forget('core.grants');
    expect(await rewards.revoke('care:lost')).toBe(true);
    expect(wallet().shells).toBe(60);
  });

  it('does not claim there is nothing to undo when it could not ask', async () => {
    await rewards.spend(boat);
    fake.forget('core.spends');
    fake.setOnline(false);
    await expect(rewards.refund(boat.key)).rejects.toBeInstanceOf(OfflineError);
    await expect(rewards.revoke('care:unknown')).rejects.toBeInstanceOf(OfflineError);
  });

  it('revokes a grant once and frees the room it used', async () => {
    const before = { ...wallet() };
    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 10, xp: 12, key: 'care:1' });
    expect(rewards.remaining('pet-care')).toBe(50);
    expect(await rewards.revoke('care:1')).toBe(true);
    expect(await rewards.revoke('care:1')).toBe(false);
    expect(wallet()).toMatchObject({ shells: before.shells, pearls: before.pearls, xp: before.xp });
    expect(rewards.remaining('pet-care')).toBe(60);
    expect((await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 10, key: 'care:1' })).duplicate).toBe(true);
    expect(await rewards.revoke('never-granted')).toBe(false);
  });

  it('never takes back more than is left in the purse', async () => {
    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 10, key: 'care:2' });
    await rewards.spend({ feature: 'pet-shop', reason: 'Sail', shells: 65 });
    expect(await rewards.revoke('care:2')).toBe(true);
    expect(wallet().shells).toBe(0);
  });

  it('tries again when the partner touches the wallet in between', async () => {
    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 10, key: 'care:3' });
    fake.onNextCas(() => fake.partnerWrote('core.wallet', 'wallet', { ...wallet(), shells: 77 }));
    expect(await rewards.revoke('care:3')).toBe(true);
    expect(wallet().shells).toBe(67);
  });

  it('forgets a grant that was still held offline', async () => {
    fake.setOnline(false);
    await rewards.grant({ feature: 'pet-care', reason: 'Fed', shells: 10, key: 'care:4' });
    expect(await rewards.revoke('care:4')).toBe(true);
    fake.setOnline(true);
    await rewards.flush();
    expect(wallet().shells).toBe(60);
  });
});

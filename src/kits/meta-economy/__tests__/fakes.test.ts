import { describe, expect, it } from 'vitest';
import { createFakeRewards } from '../testing/fakeRewards';

describe('createFakeRewards', () => {
  it('pays, limits and repeats like the real thing', async () => {
    const fake = createFakeRewards();
    const req = { key: 'play.finish', moduleId: 'x', sourceId: '1' } as const;
    expect(await fake.rewards.grant(req)).toMatchObject({ shells: 5, bondXp: 4, duplicate: false });
    expect(await fake.rewards.grant(req)).toMatchObject({ shells: 5, duplicate: true });
    for (let i = 2; i < 12; i++) await fake.rewards.grant({ ...req, sourceId: String(i) });
    expect(fake.wallet.shells).toBe(40);
    fake.nextDay('2026-12-26');
    expect(await fake.rewards.grant(req)).toMatchObject({ duplicate: false, shells: 5 });
  });
  it('completes pairs and spends', async () => {
    const fake = createFakeRewards({ shells: 30 });
    const pair = { key: 'pair.play', pairId: 'r', moduleId: 'x' } as const;
    expect(await fake.rewards.pairHalf(pair)).toMatchObject({ pair: 'half' });
    fake.partnerHalf(pair);
    expect(fake.wallet.pearls).toBe(1);
    const bought = await fake.rewards.spend({ currency: 'shells', amount: 30, itemRef: 'x:1', moduleId: 'x' });
    expect(bought.ok && (await fake.rewards.undoSpend(bought.ledgerId))).toBe(true);
    expect(await fake.rewards.spend({ currency: 'shells', amount: 31, itemRef: 'x:1', moduleId: 'x' })).toEqual({ ok: false, reason: 'insufficient' });
  });
});

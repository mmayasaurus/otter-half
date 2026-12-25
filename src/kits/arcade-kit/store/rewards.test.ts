import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArcadeMoment } from '../types';
import { twoPhones } from '../testing/phones';

afterEach(() => {
  vi.useRealTimers();
});

describe('the reward table (spec 4.9)', () => {
  it('plans keyed grants, the same for whoever is ahead', async () => {
    const { a } = await twoPhones('2026-12-23T12:00:00Z');
    const plan = (m: ArcadeMoment, ctx = {}) => a.planMoment(m, { gameId: 'arcade-cairn', key: 'k', ...ctx }, 'me', '2026-12-23');
    expect(plan('run.first-of-day')).toEqual({ mine: { key: 'ak:first:arcade-cairn:2026-12-23:me', shells: 3 }, couple: [] });
    expect(plan('daily.done').mine).toEqual({ key: 'ak:dip:k:me', shells: 10 });
    expect(plan('daily.both')).toEqual({ couple: [{ key: 'ak:dip-both:k', pearls: 1, xp: 10 }] });
    expect(plan('challenge.both-played').mine).toEqual({ key: 'ak:ch:k:me', shells: 5 });
    expect(plan('challenge.both-played').couple.map((g) => [g.pearls ?? 0, g.xp])).toEqual([[0, 6], [1, 0]]);
    expect(plan('coop.milestone', { big: true }).couple[0]).toEqual({ key: 'ak:ms:arcade-cairn:k', pearls: 3, xp: 15 });
    expect(plan('coop.milestone', { key: 'together:2026-W52' }).couple[0]!.key).toBe('ak:ms:together:2026-W52');
  });

  it('pays a moment once per key and reports what was really paid', async () => {
    const w = await twoPhones('2026-12-23T12:00:00Z');
    const pay = async (p: typeof w.a) => {
      const work = p.rewardMoment('coop.win', { gameId: 'arcade-cairn', key: 'run-1' });
      await w.pass(4000);
      return work;
    };
    expect(await pay(w.a)).toEqual([{ moment: 'coop.win', shells: 5, pearls: 1, xp: expect.any(Number) }]);
    expect(await pay(w.b)).toEqual([{ moment: 'coop.win', shells: 5, pearls: 0, xp: expect.any(Number) }]);
    expect(await pay(w.a)).toEqual([]);
    await expect(w.a.rewardMoment('coop.win', { gameId: 'arcade-cairn' })).rejects.toThrow(/needs a key/);
  });
});

import { describe, expect, it } from 'vitest';
import { pickOf, decided, T0 } from './fixtures';
import { clamHiding, clamShow, coinTumbles, sameAsk, sliceUnderPointer, tideOutcome, wheelStop } from './tide';

const ids = (n: number): string[] => Array.from({ length: n }, (_, i) => `o${String(i + 1).padStart(2, '0')}`);

describe('tideOutcome', () => {
  it('has fixed answers for fixed picks (golden)', () => {
    const coin = ['aaa', 'bbb', 'ccc'].map((id) => tideOutcome({ id, order: ids(2) }).winner);
    const wheel = ['aaa', 'bbb', 'ccc'].map((id) => tideOutcome({ id, order: ids(12) }).winner);
    const clams = ['aaa', 'bbb', 'ccc'].map((id) => clamHiding({ id, order: ids(4) }).join(' '));
    expect({ coin, wheel, clams }).toMatchInlineSnapshot(`
      {
        "clams": [
          "o03 o04 o01 o02",
          "o01 o02 o03 o04",
          "o03 o02 o04 o01",
        ],
        "coin": [
          "o01",
          "o01",
          "o02",
        ],
        "wheel": [
          "o11",
          "o01",
          "o02",
        ],
      }
    `);
  });
  it('plays best of three to two wins, in two or three rounds', () => {
    const lengths = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const { rounds, winner } = tideOutcome({ id: `b${i}`, order: ids(2), tide: { tool: 'coin', best3: true } });
      lengths.add(rounds.length);
      expect(rounds.filter((r) => r === winner)).toHaveLength(2);
    }
    expect([...lengths].sort()).toEqual([2, 3]);
  });
  it('is fair over many picks', () => {
    const wins = new Map<string, number>();
    for (let i = 0; i < 12_000; i++) {
      const { winner } = tideOutcome({ id: `pick${i}`, order: ids(6) });
      wins.set(winner, (wins.get(winner) ?? 0) + 1);
    }
    expect(wins.size).toBe(6);
    for (const n of wins.values()) {
      expect(n / 12_000).toBeGreaterThan(0.14);
      expect(n / 12_000).toBeLessThan(0.19);
    }
  });
});

describe('the show', () => {
  it('stops the wheel inside the winning slice', () => {
    for (let n = 2; n <= 12; n++) {
      for (let i = 0; i < 40; i++) {
        const p = { id: `w${i}`, order: ids(n) };
        const { winner } = tideOutcome(p);
        const angle = wheelStop(p, winner);
        expect(p.order[sliceUnderPointer(angle, n)]).toBe(winner);
        expect(angle).toBeGreaterThanOrEqual(5 * 360);
      }
    }
  });
  it('lands the coin on the right side: an odd number of half turns changes it', () => {
    for (let i = 0; i < 30; i++) {
      expect(coinTumbles({ id: `c${i}`, order: ids(2) }, 'o01', 'o02') % 2).toBe(1);
      expect(coinTumbles({ id: `c${i}`, order: ids(2) }, 'o01', 'o01') % 2).toBe(0);
    }
  });
  it('swaps two different clams five times and hides every option once', () => {
    const p = { id: 'x', order: ids(5) };
    expect(clamShow(p)).toHaveLength(5);
    expect(clamShow(p).every((s) => s.a < s.b && s.b < 5)).toBe(true);
    expect([...clamHiding(p)].sort()).toEqual(p.order);
  });
});

describe('sameAsk', () => {
  const day = (ts: number): string => new Date(ts).toISOString().slice(0, 10);
  const today = day(T0);
  const now = pickOf({ id: 'now', question: 'Dinner?', titles: ['Crème', 'Soup'] });
  const before = decided({ via: 'tide' }, { id: 'before', question: 'dinner', titles: ['SOUP', 'creme'] });
  it('ignores case, accents and order', () => {
    expect(sameAsk(now, [before, now], today, day)?.id).toBe('before');
  });
  it('takes the newest, and never one from another day, another way or the bin', () => {
    const later = { ...before, id: 'later', result: { ...before.result!, at: T0 + 1000 } };
    expect(sameAsk(now, [later, before], today, day)?.id).toBe('later');
    expect(sameAsk(now, [before], '2026-05-13', day)).toBeNull();
    expect(sameAsk(now, [{ ...before, deletedAt: 1 }], today, day)).toBeNull();
    expect(sameAsk(now, [{ ...before, result: { ...before.result!, via: 'match' } }], today, day)).toBeNull();
    expect(sameAsk(pickOf({ titles: ['Soup', 'Rice'] }), [before], today, day)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { WARMUPS } from '../content/warmups';
import { pickWarmups } from './warmup';

describe('pickWarmups', () => {
  it('shows all sixty before one comes back', () => {
    let seen: string[] = [];
    for (let i = 0; i < 20; i++) {
      const { items, startedOver } = pickWarmups(WARMUPS, seen, `s${i}`);
      expect(startedOver).toBe(false);
      expect(items).toHaveLength(3);
      expect(items.some((w) => seen.includes(w.id))).toBe(false);
      seen = [...seen, ...items.map((w) => w.id)];
    }
    expect(new Set(seen).size).toBe(60);
    expect(pickWarmups(WARMUPS, seen, 'x')).toMatchObject({ startedOver: true });
  });
  it('prefers three different kinds, and copes when only one kind is left', () => {
    expect(new Set(pickWarmups(WARMUPS, [], 'a').items.map((w) => w.category)).size).toBe(3);
    const food = WARMUPS.filter((w) => w.category !== 'food').map((w) => w.id);
    expect(pickWarmups(WARMUPS, food, 'a').items).toHaveLength(3);
  });
});

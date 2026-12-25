import { describe, expect, it } from 'vitest';
import { lintStrings } from '@/core/copy';
import own from '../keepsakes';
import { STRINGS, t } from '../strings';

describe('copy', () => {
  it('passes the house lint', () => {
    expect(lintStrings(STRINGS)).toEqual([]);
  });
  it('gives every bank six to ten variants', () => {
    const banks = ['raise.raft', 'raise.mine', 'raise.many', 'find.pool', 'find.pocket', 'join', 'card.days', 'card.bond',
      'feed.raise', 'feed.join', 'feed.set', 'feed.card', 'feed.show'];
    for (const bank of banks) {
      const n = Object.keys(STRINGS).filter((key) => new RegExp(`^${bank.replace('.', '\\.')}\\.\\d+$`).test(key)).length;
      expect([bank, n >= 6 && n <= 10]).toEqual([bank, true]);
    }
  });
  it('shows both phones the same variant', () => {
    expect(t.any('join', { name: 'Moon Scallop' }, { seed: 'a' })).toBe(t.any('join', { name: 'Moon Scallop' }, { seed: 'a' }));
  });
  it('writes a note for every find', () => {
    for (const item of own.sets.flatMap((set) => set.items)) expect(item.note?.length ?? 0).toBeGreaterThan(10);
  });
});

import { describe, expect, it } from 'vitest';
import { OTTER_FURS } from '@/core/ui';
import { randomLook, sameFur, withSlot } from './look';

const base = { fur: OTTER_FURS[0].fur, belly: OTTER_FURS[0].belly, eyes: 'round' as const, tail: 'ribbon' };

describe('otter looks', () => {
  it('sets and clears one slot and keeps everything else', () => {
    const withHat = withSlot(base, 'hat', 'beanie');
    expect(withHat).toEqual({ ...base, hat: 'beanie' });
    expect(withSlot(withHat, 'hat', null)).toEqual(base);
  });
  it('compares furs regardless of case', () => {
    expect(sameFur({ ...base, fur: base.fur.toUpperCase() }, OTTER_FURS[0])).toBe(true);
    expect(sameFur(base, OTTER_FURS[1])).toBe(false);
  });
  it('shuffles to a different fur and keeps unknown keys, for any random value', () => {
    for (const r of [0, 0.2, 0.5, 0.999999]) {
      const next = randomLook(base, () => r);
      expect(sameFur(next, base)).toBe(false);
      expect(next.tail).toBe('ribbon');
    }
    expect(randomLook(base, () => 0.99).hat).toBeUndefined();
    expect(randomLook(base, () => 0).hat).toBeTruthy();
  });
});

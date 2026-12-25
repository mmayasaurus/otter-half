import { expect, it, vi } from 'vitest';

const kit = vi.hoisted(() => ({ playItemSound: vi.fn() }));
vi.mock('@/kits/pet-goods-kit', () => kit);
const { QUIET_MS, ring } = await import('./sounds');

it('lets the goods kit play, and never retriggers the same piece at once', () => {
  expect(ring('a', 'decor-x', 1000)).toBe(true);
  expect(ring('a', 'decor-x', 1000 + QUIET_MS - 1)).toBe(false);
  expect(ring('b', 'decor-y', 1100)).toBe(true);
  expect(ring('a', 'decor-x', 1000 + QUIET_MS)).toBe(true);
  expect(kit.playItemSound.mock.calls).toEqual([['decor-x'], ['decor-y'], ['decor-x']]);
});

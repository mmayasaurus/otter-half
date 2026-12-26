import { expect, it } from 'vitest';
import { comesFirst } from './couple';

it('puts the two of you in the same order on both phones', () => {
  const early = { id: 'z', joinedAt: 1 };
  const later = { id: 'a', joinedAt: 2 };
  expect([comesFirst(early, later), comesFirst(later, early)]).toEqual([true, false]);
  const twin = { id: 'b', joinedAt: 2 };
  expect([comesFirst(later, twin), comesFirst(twin, later)]).toEqual([true, false]);
  expect(comesFirst(later, null)).toBe(true);
});

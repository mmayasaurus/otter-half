import { expect, it } from 'vitest';
import { tapPlan } from './tapPlan';

it.each([
  ['preview', 'lift+propose', 'propose'],
  ['instant-undo', 'lift', 'propose'],
  ['instant', 'lift', 'propose'],
  ['explicit', 'lift+propose', 'use-play-button'],
] as const)('%s: first %s, then %s', (policy, first, second) => {
  expect(tapPlan(policy, false)).toBe(first);
  expect(tapPlan(policy, true)).toBe(second);
});

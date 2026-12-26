import { describe, expect, test } from 'vitest';
import { QUIET_MS, createTapGuard } from './guard';

describe('the tap guard', () => {
  test('nothing is held back before anybody has acted, whatever changes on its own', () => {
    const guard = createTapGuard();
    expect(guard.blocks(0)).toBe(false);
    guard.changed(100);
    expect(guard.blocks(101)).toBe(false);
  });

  test('the second half of a double tap is left out, a later tap counts', () => {
    const guard = createTapGuard();
    guard.acted(1000);
    expect([180, 300, QUIET_MS - 1].map((gap) => guard.blocks(1000 + gap))).toEqual([true, true, true]);
    expect(guard.blocks(1000 + QUIET_MS)).toBe(false);
  });

  test('a tap made in time is left out however late it is handled', () => {
    const guard = createTapGuard();
    guard.acted(1000);
    guard.changed(2400); // the phone was busy: the strip was only drawn now
    expect(guard.blocks(1200)).toBe(true);
  });

  test('controls that only change once the server has answered start the quiet moment again', () => {
    const guard = createTapGuard();
    guard.acted(1000);
    guard.changed(2500);
    expect(guard.blocks(2700)).toBe(true);
    expect(guard.blocks(2500 + QUIET_MS)).toBe(false);
    // The partner's move, minutes later, is not my double tap.
    guard.changed(90_000);
    expect(guard.blocks(90_001)).toBe(false);
  });
});

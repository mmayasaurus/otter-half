import { describe, expect, it } from 'vitest';
import { DEFAULT_CAPS, bumpCounter, cleanAmount, counterFor, planGrant, remainingToday } from './rewards.logic';
import type { CapCounter } from './rewards.logic';

const today = '2026-12-25';

describe('cleanAmount', () => {
  it('keeps whole positive numbers and zeroes the rest', () => {
    expect(cleanAmount(5)).toBe(5);
    expect(cleanAmount(5.9)).toBe(5);
    expect(cleanAmount(-3)).toBe(0);
    expect(cleanAmount(Number.NaN)).toBe(0);
    expect(cleanAmount(Number.POSITIVE_INFINITY)).toBe(0);
    expect(cleanAmount(undefined)).toBe(0);
    expect(cleanAmount('7')).toBe(0);
  });
});

describe('daily caps', () => {
  it('defaults to 60 per feature and 400 per member', () => {
    expect(DEFAULT_CAPS).toEqual({ shellsPerFeaturePerDay: 60, shellsPerMemberPerDay: 400 });
  });

  it('pays in full while under the caps', () => {
    expect(planGrant({ feature: 'word-daily', shells: 10 }, undefined, today)).toEqual({
      shells: 10,
      pearls: 0,
      xp: 10,
      capped: false,
      counted: 10,
    });
  });

  it('trims to what is left for the feature', () => {
    const counter: CapCounter = { day: today, total: 55, f: { 'word-daily': 55 } };
    const plan = planGrant({ feature: 'word-daily', shells: 10 }, counter, today);
    expect(plan).toMatchObject({ shells: 5, capped: true, counted: 5, xp: 5 });
    expect(planGrant({ feature: 'word-daily', shells: 10 }, bumpCounter(counter, today, 'word-daily', 5), today)).toMatchObject({
      shells: 0,
      capped: true,
      xp: 0,
    });
  });

  it('lets another feature keep paying after one is capped', () => {
    const counter: CapCounter = { day: today, total: 60, f: { 'word-daily': 60 } };
    expect(planGrant({ feature: 'table-chess', shells: 10 }, counter, today).shells).toBe(10);
  });

  it('applies the member-wide cap across features', () => {
    const counter: CapCounter = { day: today, total: 395, f: { a: 60, b: 60, c: 60, d: 60, e: 60, f: 60, g: 35 } };
    expect(planGrant({ feature: 'h', shells: 20 }, counter, today)).toMatchObject({ shells: 5, capped: true });
    expect(remainingToday(counter, today, 'h')).toEqual({ feature: 60, total: 5, shells: 5 });
    expect(remainingToday(counter, today, 'g')).toEqual({ feature: 25, total: 5, shells: 5 });
  });

  it('starts fresh on a new local day', () => {
    const counter: CapCounter = { day: '2026-12-24', total: 400, f: { 'word-daily': 60 } };
    expect(planGrant({ feature: 'word-daily', shells: 10 }, counter, today)).toMatchObject({ shells: 10, capped: false });
    expect(counterFor(counter, today)).toEqual({ day: today, total: 0, f: {} });
    expect(bumpCounter(counter, today, 'word-daily', 10)).toEqual({ day: today, total: 10, f: { 'word-daily': 10 } });
  });

  it('never caps Pearls', () => {
    const counter: CapCounter = { day: today, total: 400, f: { 'us-ritual': 60 } };
    expect(planGrant({ feature: 'us-ritual', shells: 5, pearls: 3 }, counter, today)).toEqual({
      shells: 0,
      pearls: 3,
      xp: 30,
      capped: true,
      counted: 0,
    });
  });

  it('lets one-off milestones bypass and not count', () => {
    const counter: CapCounter = { day: today, total: 400, f: { 'meta-bond': 60 } };
    expect(planGrant({ feature: 'meta-bond', shells: 100, uncapped: true }, counter, today)).toEqual({
      shells: 100,
      pearls: 0,
      xp: 100,
      capped: false,
      counted: 0,
    });
  });

  it('accepts custom caps', () => {
    const caps = { shellsPerFeaturePerDay: 5, shellsPerMemberPerDay: 8 };
    expect(planGrant({ feature: 'a', shells: 9 }, undefined, today, caps).shells).toBe(5);
    expect(planGrant({ feature: 'b', shells: 9 }, { day: today, total: 5, f: { a: 5 } }, today, caps).shells).toBe(3);
  });
});

describe('xp', () => {
  it('defaults to shells + 10 × pearls of what was granted', () => {
    expect(planGrant({ feature: 'a', shells: 7, pearls: 2 }, undefined, today).xp).toBe(27);
    expect(planGrant({ feature: 'a' }, undefined, today)).toMatchObject({ shells: 0, pearls: 0, xp: 0 });
  });

  it('uses an explicit amount, including zero', () => {
    expect(planGrant({ feature: 'a', shells: 7, xp: 40 }, undefined, today).xp).toBe(40);
    expect(planGrant({ feature: 'a', shells: 7, xp: 0 }, undefined, today).xp).toBe(0);
    expect(planGrant({ feature: 'a', xp: 15 }, undefined, today)).toMatchObject({ shells: 0, xp: 15, capped: false });
  });

  it('scales an explicit amount down with capped Shells', () => {
    const half: CapCounter = { day: today, total: 55, f: { a: 55 } };
    expect(planGrant({ feature: 'a', shells: 10, xp: 40 }, half, today).xp).toBe(20);
    const full: CapCounter = { day: today, total: 60, f: { a: 60 } };
    expect(planGrant({ feature: 'a', shells: 10, xp: 40 }, full, today).xp).toBe(0);
    expect(planGrant({ feature: 'a', shells: 10, pearls: 1, xp: 40 }, full, today).xp).toBe(20);
  });
});

describe('bumpCounter', () => {
  it('adds to the feature and the total without mutating', () => {
    const start: CapCounter = { day: today, total: 12, f: { a: 12 } };
    const next = bumpCounter(start, today, 'b', 8);
    expect(next).toEqual({ day: today, total: 20, f: { a: 12, b: 8 } });
    expect(start).toEqual({ day: today, total: 12, f: { a: 12 } });
    expect(bumpCounter(start, today, 'a', 0)).toEqual(start);
  });
});

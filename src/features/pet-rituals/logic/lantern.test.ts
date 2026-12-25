import { describe, expect, it } from 'vitest';
import { autoClose, isLanternTime, isLit, lanternMinutes, lanternPhase, readNight, roundUpTo5, shouldLog, tonight } from './lantern';
import type { LanternNight } from './lantern';

const MIN = 60_000;
const rec = (o: Partial<LanternNight> = {}): LanternNight => ({ night: '2026-12-25', litAt: 0, ticks: [false, false, false], ...o });

describe('lanternPhase', () => {
  it.each([
    [0, 0, 'lit', 30, false],
    [10, 1 / 3, 'lit', 20, true],
    [20, 2 / 3, 'low', 10, true],
    [30, 1, 'ember', 0, true],
    [45, 1, 'ember', 0, true],
  ] as const)('%i minutes in', (min, dim, stage, left, night) => {
    const p = lanternPhase(min * MIN);
    expect(p).toMatchObject({ stage, minutesLeft: left, night });
    expect(p.dim).toBeCloseTo(dim, 6);
  });
  it('speaks in fives', () => expect([20, 19, 16, 15, 1, 0].map(roundUpTo5)).toEqual([20, 20, 20, 15, 5, 0]));
});

it('knows when an evening has started', () => {
  const at = (h: number, m = 0): number => h * 60 + m;
  expect(isLanternTime(null, at(23))).toBe(false);
  const late = { h: 21, m: 30 };
  expect([at(21, 29), at(21, 30), at(0, 10), at(4, 59), at(5)].map((t) => isLanternTime(late, t))).toEqual([false, true, true, true, false]);
  const after = { h: 0, m: 30 };
  expect([at(23, 50), at(0, 29), at(0, 30), at(4, 59), at(5)].map((t) => isLanternTime(after, t))).toEqual([false, false, true, true, false]);
});

it('credits a tick or five minutes', () => {
  expect(shouldLog({ ticks: [false, false, false], elapsedMs: 5 * MIN - 1 })).toBe(false);
  expect(shouldLog({ ticks: [false, false, false], elapsedMs: 5 * MIN })).toBe(true);
  expect(shouldLog({ ticks: [false, true, false], elapsedMs: 0 })).toBe(true);
  expect([0, 12.6 * MIN, 80 * MIN].map(lanternMinutes)).toEqual([1, 13, 30]);
});

describe('autoClose', () => {
  it('leaves a lantern alone for an hour and a half', () => {
    expect(autoClose(null, 0, '2026-12-25')).toBeNull();
    expect(autoClose(rec(), 90 * MIN - 1, '2026-12-25')).toBeNull();
    expect(autoClose(rec({ endedAt: 5 }), 900 * MIN, '2026-12-26')).toBeNull();
  });
  it('then credits at most thirty minutes', () => {
    expect(autoClose(rec(), 90 * MIN, '2026-12-25')).toEqual({ elapsedMs: 30 * MIN, log: true, tonight: true });
    expect(autoClose(rec(), 90_000, '2026-12-25', 60)).toEqual({ elapsedMs: 30 * MIN, log: true, tonight: true });
  });
  it('closes an earlier night once, however short it was', () => {
    expect(autoClose(rec(), 2 * MIN, '2026-12-26')).toEqual({ elapsedMs: 2 * MIN, log: false, tonight: false });
    expect(autoClose(rec({ ticks: [true, false, false] }), 2 * MIN, '2026-12-26')).toMatchObject({ log: true });
    expect(autoClose(rec({ loggedEntryId: 'x' }), 99 * MIN, '2026-12-26')).toMatchObject({ log: false });
  });
});

it('reads tonight only', () => {
  expect(tonight(rec(), '2026-12-25')).toEqual(rec());
  expect(tonight(rec(), '2026-12-26')).toBeNull();
  expect([isLit(null), isLit(rec()), isLit(rec({ endedAt: 1 }))]).toEqual([false, true, false]);
  expect(readNight(rec())).toEqual(rec());
  expect([readNight(null), readNight({ night: 'x' }), readNight({ ...rec(), ticks: [true] })]).toEqual([null, null, null]);
});

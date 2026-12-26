import { describe, expect, it } from 'vitest';
import { dwellMs, planCatchUp, unseenRecords, watchdogMs } from './catchup';

const rec = (n: number, by: string, events = 1) => ({ n, by, events: Array.from({ length: events }, (_, i) => i) });

describe('unseenRecords', () => {
  // number 3 was undone and never used again
  const all = [rec(1, 'me'), rec(2, 'sam'), rec(4, 'me'), rec(5, 'sam', 2), rec(7, 'sam'), rec(8, 'sam', 3)];
  const numbers = (events: number, truncated = false) => unseenRecords(all, 'me', { events: Array(events).fill(0), truncated }).map((r) => r.n);

  it('walks back until the events add up', () => {
    expect(numbers(6)).toEqual([5, 7, 8]);
  });
  it('leaves out what was seen before', () => {
    expect(numbers(3)).toEqual([8]);
    expect(numbers(4)).toEqual([7, 8]);
  });
  it('takes the whole block when the run was cut, and never crosses my own move', () => {
    expect(numbers(1, true)).toEqual([5, 7, 8]);
    expect(numbers(99)).toEqual([5, 7, 8]);
  });
  it("goes by the run's first commit when it is known", () => {
    const from = (n: number, truncated = false) => unseenRecords(all, 'me', { from: n, events: [], truncated }).map((r) => r.n);
    expect(from(7)).toEqual([7, 8]);
    expect(from(2)).toEqual([5, 7, 8]); // never crosses my own move
    expect(from(8, true)).toEqual([5, 7, 8]);
  });
  it('counts a move the table played for me as theirs', () => {
    const auto = (n: number) => ({ ...rec(n, 'me'), auto: true });
    const both = [rec(1, 'me'), rec(2, 'sam'), auto(3), rec(4, 'sam'), auto(5)];
    const get = (run: object) => unseenRecords(both, 'me', { events: [], truncated: false, ...run }).map((r) => r.n);
    expect(get({ from: 4 })).toEqual([4, 5]);
    expect(get({ from: 2 })).toEqual([2, 3, 4, 5]);
    expect(get({ events: [1, 2] })).toEqual([4, 5]);
    expect(get({ truncated: true })).toEqual([2, 3, 4, 5]);
  });
  it('copes with nothing', () => {
    expect(unseenRecords([], 'me', { events: [1], truncated: true })).toEqual([]);
    expect(unseenRecords([rec(1, 'me')], 'me', { events: [1], truncated: false })).toEqual([]);
  });
});

describe('planCatchUp', () => {
  it('plays a short run whole', () => {
    const turns = [rec(1, 'a'), rec(2, 'a')];
    expect(planCatchUp(turns)).toEqual({ play: turns, earlier: 0 });
    expect(planCatchUp([])).toEqual({ play: [], earlier: 0 });
  });
  it('keeps the last eight commits', () => {
    const { play, earlier } = planCatchUp(Array.from({ length: 12 }, (_, i) => rec(i + 1, 'a')));
    expect(play.map((t) => t.n)).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
    expect(earlier).toBe(4);
  });
  it('keeps at most 24 events, but always the newest commit, and never counts a hidden one', () => {
    expect(planCatchUp([rec(1, 'a', 10), rec(2, 'a', 10), rec(3, 'a', 10)]).play.map((t) => t.n)).toEqual([2, 3]);
    expect(planCatchUp([rec(1, 'a', 0), rec(2, 'a'), rec(3, 'a', 0)])).toMatchObject({ earlier: 0, play: [{ n: 2 }] });
    expect(planCatchUp([rec(1, 'a', 0)])).toEqual({ play: [], earlier: 0 });
    expect(planCatchUp([rec(1, 'a'), rec(2, 'a', 40)])).toMatchObject({ earlier: 1, play: [{ n: 2 }] });
  });
});

it.each([
  [1, 1, false, 600], [4, 1, false, 600], [5, 1, false, 520], [6, 1, false, 520], [7, 1, false, 450], [8, 1, false, 450],
  [3, 0.5, false, 1200], [3, 2, false, 300], [3, 'off', false, 700], [8, 2, true, 700],
] as const)('dwellMs(%i, %s, reduced %s)', (steps, speed, reduced, want) => {
  expect(dwellMs(steps, speed, reduced)).toBe(want);
});

it('watchdogMs scales with the events and the speed and stops at six seconds', () => {
  expect(watchdogMs(2, 1)).toBe(2200);
  expect(watchdogMs(2, 2)).toBe(1100);
  expect(watchdogMs(2, 0.5)).toBe(4400);
  expect(watchdogMs(100, 1)).toBe(6000);
  expect(watchdogMs(1, 'off')).toBe(1850);
});

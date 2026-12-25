import { describe, expect, it } from 'vitest';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { RING_PACK, solveRing } from '@/kits/word-puzzle-kit';
import { RING } from './fixtures';
import {
  addDays, dayNumber, fitsLetters, initialOrder, isDayKey, isOrderOf, makePayload, payloadFor, puzzleOf, ringIndexForDay, swayOrder,
} from './ring';

const dict = loadTestDictionary('core');

describe('day arithmetic', () => {
  it('counts from the epoch, across leap days and backwards', () => {
    expect(dayNumber('2026-01-01')).toBe(0);
    expect(dayNumber('2026-12-25')).toBe(358);
    expect(dayNumber('2028-03-01') - dayNumber('2028-02-28')).toBe(2);
    expect(dayNumber('2025-12-31')).toBe(-1);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });
  it('knows a day key from a typo', () => {
    expect(isDayKey('2026-02-28')).toBe(true);
    for (const bad of ['2026-02-30', '2026-2-3', 'today', '']) expect(isDayKey(bad)).toBe(false);
  });
});

describe('ringIndexForDay', () => {
  const run = (space: string, from: number, n: number, size: number) =>
    Array.from({ length: n }, (_, i) => ringIndexForDay(space, addDays('2026-01-01', from + i), 0, size));
  it('is the same on both phones and different between Rafts', () => {
    expect(run('raft-a', 0, 20, 500)).toEqual(run('raft-a', 0, 20, 500));
    expect(run('raft-a', 0, 20, 500)).not.toEqual(run('raft-b', 0, 20, 500));
  });
  it('never repeats a ring within a cycle and starts the next one in a new order', () => {
    const first = run('raft-a', 0, 40, 40);
    const second = run('raft-a', 40, 40, 40);
    expect(new Set(first).size).toBe(40);
    expect(new Set(second).size).toBe(40);
    expect(second).not.toEqual(first);
    expect(new Set(run('raft-a', -40, 40, 40)).size).toBe(40);
  });
  it('stays inside the real pack', () => {
    for (const i of run('raft-a', -3, 30, RING_PACK.length)) {
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(RING_PACK.length);
    }
  });
});

describe('makePayload', () => {
  it('stores the counts of a fresh solve', () => {
    const p = payloadFor(dict, puzzleOf(RING), 7);
    const solved = solveRing(dict, puzzleOf(RING));
    expect(p).toMatchObject({ letters: RING, packIndex: 7, requiredCount: solved.required.length, maxScore: solved.maxScore });
    expect(p.bloomCount).toBeGreaterThan(0);
  });
  it('steps past rings that have no full bloom, and takes what it gets after five tries', () => {
    const poor = puzzleOf('qwxzvjk');
    const good = puzzleOf(RING);
    const today = ringIndexForDay('raft-a', '2026-05-01');
    expect(makePayload(dict, 'raft-a', '2026-05-01', (i) => (i === today ? poor : good)).letters).toBe(RING);
    let asked = 0;
    const p = makePayload(dict, 'raft-a', '2026-05-01', () => (asked++, poor));
    expect(asked).toBe(6);
    expect(p.requiredCount).toBe(0);
  });
  it('gives real days a real ring', () => {
    for (let i = 0; i < 12; i++) {
      const p = makePayload(dict, 'raft-a', addDays('2026-12-01', i));
      expect(new Set(p.letters).size).toBe(7);
      expect(p.requiredCount).toBeGreaterThanOrEqual(12);
      expect(p.bloomCount).toBeGreaterThan(0);
    }
  });
});

describe('petal order', () => {
  it('starts alike everywhere and holds the six petals', () => {
    const order = initialOrder('d.2026-05-01', RING);
    expect(order).toBe(initialOrder('d.2026-05-01', RING));
    expect(isOrderOf(order, RING)).toBe(true);
    expect(isOrderOf('abcdef', RING)).toBe(false);
    expect(isOrderOf(null, RING)).toBe(false);
  });
  it('sways to a different order every time, never touching the heart', () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647), seed / 2147483647);
    let order = 'abekln';
    for (let i = 0; i < 300; i++) {
      const next = swayOrder(order, random);
      expect(next).not.toBe(order);
      expect(isOrderOf(next, RING)).toBe(true);
      order = next;
    }
    expect(swayOrder('abekln', () => 0.9999)).not.toBe('abekln');
  });
});

it('fitsLetters wants four ring letters with the heart', () => {
  for (const ok of ['tank', 'kettle', 'blanket']) expect(fitsLetters(RING, ok)).toBe(true);
  for (const no of ['bleak', 'ankle', 'tables', 'tab']) expect(fitsLetters(RING, no)).toBe(false);
});

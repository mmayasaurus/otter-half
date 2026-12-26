import { describe, expect, it } from 'vitest';
import { A, B, MIN, T0, yarnOf } from './fixtures';
import { rewardSlots } from './rewards';

const DAY = 24 * 60 * MIN;
const keyOf = (ms: number): string => String(Math.floor((ms - T0) / DAY));

describe('paid lines', () => {
  it('ranks my lines of today across every yarn', () => {
    const yarns = [yarnOf(4, {}, { id: 'm2', at: T0 + 30_000 }), yarnOf(5, {}, { id: 'm1' })];
    expect(rewardSlots(yarns, A, '0', keyOf)).toEqual([
      { slot: 1, matchId: 'm1', turn: 1 }, { slot: 2, matchId: 'm2', turn: 1 }, { slot: 3, matchId: 'm1', turn: 3 },
      { slot: 4, matchId: 'm2', turn: 3 }, { slot: 5, matchId: 'm1', turn: 5 },
    ]);
    expect(rewardSlots(yarns, B, '0', keyOf)).toHaveLength(4);
  });
  it('breaks ties by yarn, so both of my devices agree', () => {
    const yarns = [yarnOf(1, {}, { id: 'm9' }), yarnOf(1, {}, { id: 'm3' })];
    expect(rewardSlots(yarns, A, '0', keyOf).map((s) => s.matchId)).toEqual(['m3', 'm9']);
  });
  it('starts over at midnight', () => {
    const late = yarnOf(4, {}, { at: T0 + DAY - 2.5 * MIN });
    expect(rewardSlots([late], A, '0', keyOf).map((s) => s.turn)).toEqual([1]);
    expect(rewardSlots([late], A, '1', keyOf).map((s) => [s.slot, s.turn])).toEqual([[1, 3]]);
  });
});

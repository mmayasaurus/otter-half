import { describe, expect, it } from 'vitest';
import type { GrantReceipt } from '@/core/services';
import { grantLine, ritualLine } from './words';

const receipt = (over: Partial<GrantReceipt>): GrantReceipt => ({ shells: 0, pearls: 0, xp: 0, duplicate: false, capped: false, queued: false, levelUp: null, ...over });

describe('grantLine', () => {
  it('counts what was collected, one or many', () => {
    expect(grantLine(receipt({ shells: 10, pearls: 1 }))).toBe('Collected 10 Shells and 1 Pearl');
    expect(grantLine(receipt({ shells: 1 }))).toBe('Collected 1 Shell and 0 Pearls');
  });

  it('says why nothing, or nothing yet, was collected', () => {
    expect(grantLine(receipt({ duplicate: true }))).toMatch(/^Already collected/);
    expect(grantLine(receipt({ queued: true, shells: 10 }))).toMatch(/back online/);
    expect(grantLine(receipt({ capped: true }))).toMatch(/resting until morning/);
  });

  it('a grant that the daily cap only reduced still names the amount', () => {
    expect(grantLine(receipt({ capped: true, shells: 4 }))).toBe('Collected 4 Shells and 0 Pearls');
  });
});

describe('ritualLine', () => {
  it('tells apart who has looked, and never blames the one who has not', () => {
    const lines = [[true, true], [true, false], [false, true], [false, false]].map(([mine, theirs]) => ritualLine(mine, theirs, 'Blake'));
    expect(new Set(lines).size).toBe(4);
    expect(lines[1]).toBe('You looked. Blake can look any time today');
  });
});

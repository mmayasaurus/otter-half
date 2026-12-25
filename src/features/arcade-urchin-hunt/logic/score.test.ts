import { describe, expect, it } from 'vitest';
import { QUICK_CAP_MS, quickScore } from './score';

describe('quickScore', () => {
  it('is the active time for a clean run', () => {
    expect(quickScore({ activeMs: 83_456.4, ouches: 0, hints: 0, safeCellsLeft: 0 })).toBe(83_456);
  });
  it('adds 15 s per ouch, 10 s per hint and 6 s per cell left', () => {
    expect(quickScore({ activeMs: 60_000, ouches: 2, hints: 3, safeCellsLeft: 0 })).toBe(120_000);
    expect(quickScore({ activeMs: 60_000, ouches: 3, hints: 0, safeCellsLeft: 40 })).toBe(60_000 + 45_000 + 240_000);
  });
  it('stops at 59:59', () => {
    expect(quickScore({ activeMs: 3_598_000, ouches: 1, hints: 0, safeCellsLeft: 0 })).toBe(QUICK_CAP_MS);
    expect(QUICK_CAP_MS).toBe(3_599_000);
  });
  it('a clear beats a wash-out of the same length', () => {
    const base = { activeMs: 90_000, hints: 0 };
    expect(quickScore({ ...base, ouches: 2, safeCellsLeft: 0 })).toBeLessThan(quickScore({ ...base, ouches: 3, safeCellsLeft: 1 }));
  });
});

import { describe, expect, it } from 'vitest';
import { BREATH_TOTAL_MS, breathAt, breathCounts } from './breath';

describe('breathAt', () => {
  it('is three cycles of in 4 s, out 6 s', () => {
    expect(BREATH_TOTAL_MS).toBe(30_000);
    expect(breathAt(0)).toMatchObject({ phase: 'in', cycle: 0, progress: 0, lungs: 0, done: false, turn: 0 });
    expect(breathAt(3999).phase).toBe('in');
    expect(breathAt(4000)).toMatchObject({ phase: 'out', cycle: 0, progress: 0, lungs: 1, turn: 1 });
    expect(breathAt(9999).phase).toBe('out');
    expect(breathAt(10_000)).toMatchObject({ phase: 'in', cycle: 1, turn: 2 });
    expect(breathAt(24_000)).toMatchObject({ phase: 'out', cycle: 2, turn: 5 });
    expect(breathAt(29_999).done).toBe(false);
    expect(breathAt(30_000)).toMatchObject({ done: true, lungs: 0, turn: 6 });
    expect(breathAt(99_000).done).toBe(true);
  });
  it('fills and empties the lungs smoothly within 0..1', () => {
    let prev = 0;
    for (let t = 0; t <= 4000; t += 100) {
      const l = breathAt(t).lungs;
      expect(l).toBeGreaterThanOrEqual(prev - 1e-9);
      expect(l).toBeLessThanOrEqual(1);
      prev = l;
    }
    for (let t = 4000; t < 10_000; t += 100) {
      const l = breathAt(t).lungs;
      expect(l).toBeLessThanOrEqual(prev + 1e-9);
      expect(l).toBeGreaterThanOrEqual(0);
      prev = l;
    }
    expect(breathAt(-50)).toMatchObject({ phase: 'in', progress: 0 });
  });
});

describe('breathCounts', () => {
  it('logs after 20 s or more, and nothing before', () => {
    expect(breathCounts(0)).toBe(false);
    expect(breathCounts(19_999)).toBe(false);
    expect(breathCounts(20_000)).toBe(true);
    expect(breathCounts(30_000)).toBe(true);
  });
});

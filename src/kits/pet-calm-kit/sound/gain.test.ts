import { describe, expect, it } from 'vitest';
import { layerNodeGain, masterGain, remainingSecFor, stopGain } from './gain';

describe('gain laws', () => {
  it('follows a square law with headroom', () => {
    expect(masterGain(0)).toBe(0);
    expect(masterGain(0.5)).toBeCloseTo(0.2);
    expect(masterGain(1)).toBeCloseTo(0.8);
    expect(masterGain(5)).toBeCloseTo(0.8);
    expect(masterGain(Number.NaN)).toBe(0);
  });

  it('clamps layer gains', () => {
    expect([layerNodeGain(-1), layerNodeGain(0.5), layerNodeGain(3), layerNodeGain(1, 0.4)]).toEqual([0, 0.5, 1, 0.4]);
  });

  it('is full before the tail, falls in a straight line, and stays at zero', () => {
    const end = 100_000;
    expect(stopGain(0, undefined)).toBe(1);
    expect(stopGain(0, null)).toBe(1);
    expect(stopGain(79_000, end)).toBe(1);
    expect(stopGain(80_000, end)).toBe(1);
    expect(stopGain(90_000, end)).toBeCloseTo(0.5);
    expect(stopGain(95_000, end)).toBeCloseTo(0.25);
    expect(stopGain(end, end)).toBe(0);
    expect(stopGain(end + 60_000, end)).toBe(0);
    expect(remainingSecFor(end - 1, end)).toBe(1);
    expect(remainingSecFor(0, undefined)).toBeUndefined();
  });
});

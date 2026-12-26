import { describe, expect, it } from 'vitest';
import { DEAD_ZONE, PRESET, depth, depthPhrase, fromPointer, isRough, nudge, padFits, padToState } from './pad';

describe('padToState', () => {
  it('is null inside the dead zone and a state right on its edge', () => {
    expect(padToState(0, 0)).toBeNull();
    expect(padToState(0.1, 0.1)).toBeNull();
    expect(padToState(0.14, 0)).toBeNull();
    expect(padToState(DEAD_ZONE, 0)).toBe('sparkling');
    expect(padToState(-0.11, -0.11)).toBe('foggy');
  });
  it('maps every quadrant', () => {
    expect(padToState(0.5, 0.5)).toBe('sparkling');
    expect(padToState(0.5, -0.5)).toBe('still');
    expect(padToState(-0.5, 0.5)).toBe('choppy');
    expect(padToState(-0.5, -0.5)).toBe('foggy');
  });
  it('puts the axes on the pleasant and high-energy side', () => {
    expect(padToState(0, 0.5)).toBe('sparkling');
    expect(padToState(-0.01, 0.5)).toBe('choppy');
    expect(padToState(0.5, 0)).toBe('sparkling');
    expect(padToState(0.5, -0.01)).toBe('still');
    expect(padToState(0, -0.5)).toBe('still');
    expect(padToState(-0.5, 0)).toBe('choppy');
  });
  it('presets map to their own state at depth 2', () => {
    for (const [state, p] of Object.entries(PRESET)) {
      expect(padToState(p.x, p.y)).toBe(state);
      expect(depth(p.x, p.y)).toBe(2);
    }
  });
});

describe('depth', () => {
  it('switches at 0.45 and 0.8 on the larger axis', () => {
    expect(depth(0.44, 0.1)).toBe(1);
    expect(depth(0.45, 0.1)).toBe(2);
    expect(depth(-0.1, -0.79)).toBe(2);
    expect(depth(-0.1, -0.8)).toBe(3);
    expect(depth(1, 1)).toBe(3);
  });
  it('phrases', () => {
    expect(depthPhrase('choppy', 1)).toBe('A touch choppy');
    expect(depthPhrase('still', 2)).toBe('Still');
    expect(depthPhrase('sparkling', 3)).toBe('Very sparkling');
  });
});

describe('pointer and keyboard', () => {
  it('converts pointer positions, flips y, clamps and rounds', () => {
    expect(fromPointer(150, 50, 100, 100, 100)).toEqual({ x: 0.5, y: 0.5 });
    expect(fromPointer(-40, 400, 100, 100, 100)).toEqual({ x: -1, y: -1 });
    expect(fromPointer(133.333, 100, 100, 100, 100)).toEqual({ x: 0.33, y: 0 });
    expect(fromPointer(1, 1, 0, 0, 0)).toEqual({ x: 0, y: 0 });
  });
  it('arrow keys move by 0.1 and clamp', () => {
    expect(nudge({ x: 0, y: 0 }, 1, 0)).toEqual({ x: 0.1, y: 0 });
    expect(nudge({ x: 0.95, y: -0.95 }, 1, -1)).toEqual({ x: 1, y: -1 });
  });
  it('rough means choppy or foggy', () => {
    expect([isRough('choppy'), isRough('foggy'), isRough('still'), isRough('sparkling')]).toEqual([true, true, false, false]);
  });
});

it('swaps the pad for the list once its names no longer fit side by side', () => {
  expect(padFits(240, 16)).toBe(true); // the smallest pad at the ordinary text size
  expect(padFits(320, 24)).toBe(true); // 150% on a tall phone
  expect(padFits(240, 20)).toBe(false);
  expect(padFits(320, 32)).toBe(false); // 200%
});

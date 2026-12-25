import { describe, expect, it } from 'vitest';
import { beads, captainLine, captainView, knotsLabel, leaves, ropeOffset } from './weekly';

describe('ropeOffset', () => {
  it('is the lead in knots, clamped to six either way', () => {
    expect(ropeOffset(3, 2)).toBe(1);
    expect(ropeOffset(2, 5)).toBe(-3);
    expect(ropeOffset(20, 0)).toBe(6);
    expect(ropeOffset(0, 20)).toBe(-6);
    expect(ropeOffset(0, 0)).toBe(0);
  });
});

describe('caps', () => {
  it('draws at most eight beads and twelve leaves, then +n', () => {
    expect(beads(8)).toEqual({ shown: 8, more: 0 });
    expect(beads(11)).toEqual({ shown: 8, more: 3 });
    expect(leaves(12)).toEqual({ shown: 12, more: 0 });
    expect(leaves(15)).toEqual({ shown: 12, more: 3 });
    expect(beads(Number.NaN)).toEqual({ shown: 0, more: 0 });
  });
});

describe('captain', () => {
  const line = (captain: string | undefined): string | undefined => captainLine(captainView(captain, 'm1', 'm2'), 'Mara', 'Jo');
  it('names me, the partner, both or nobody', () => {
    expect(line('m1')).toBe("Last week's captain: Mara");
    expect(line('m2')).toBe("Last week's captain: Jo");
    expect(line('tie')).toBe('Last week: co-captains');
    expect(line(undefined)).toBeUndefined();
    expect(line('someone-else')).toBeUndefined();
  });
});

it('says the knots in words', () => {
  expect(knotsLabel(3, 'Sam', 2)).toBe('You have 3 knots, Sam has 2');
  expect(knotsLabel(1, 'Sam', 0)).toBe('You have 1 knot, Sam has 0');
});

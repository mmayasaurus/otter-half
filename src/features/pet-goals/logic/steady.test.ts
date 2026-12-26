import { describe, expect, it } from 'vitest';
import { rowsMoved, sameOrder, steadyOrder } from './steady';

describe('steadyOrder', () => {
  it('leaves a ticked row where it was', () => {
    expect(steadyOrder(['a', 'b', 'c'], ['b', 'c', 'a'])).toEqual(['a', 'b', 'c']);
  });
  it('drops what is gone and puts what is new behind its neighbour', () => {
    expect(steadyOrder(['a', 'b', 'c'], ['b', 'x', 'c'])).toEqual(['b', 'x', 'c']);
    expect(steadyOrder(['a', 'b'], ['new', 'a', 'b'])).toEqual(['new', 'a', 'b']);
    expect(steadyOrder([], ['a', 'b'])).toEqual(['a', 'b']);
  });
  it('holds exactly the wanted rows, whatever was shown', () => {
    const natural = ['d', 'a', 'e', 'c'];
    expect([...steadyOrder(['a', 'b', 'c'], natural)].sort()).toEqual([...natural].sort());
  });
});

describe('rowsMoved', () => {
  it('is about rows that were on screen, not about new ones at the end', () => {
    expect(rowsMoved(['a', 'b'], ['a', 'b', 'c'])).toBe(false);
    expect(rowsMoved(['a', 'b'], ['b'])).toBe(true);
    expect(rowsMoved(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(rowsMoved(['a', 'b'], ['x', 'a', 'b'])).toBe(true);
    expect(sameOrder(['a'], ['a'])).toBe(true);
    expect(sameOrder(['a'], ['a', 'b'])).toBe(false);
  });
});

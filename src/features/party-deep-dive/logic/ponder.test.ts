import { describe, expect, it } from 'vitest';
import { findFrom, nextPlace, PONDER_START, ponderOrder, prevPlace } from './ponder';

const ids = Array.from({ length: 40 }, (_, i) => `c${i}`);

describe('ponder', () => {
  it('keeps one order per member and shuffle, whatever order the ids came in', () => {
    const a = ponderOrder(ids, 'a', 0);
    expect(ponderOrder([...ids].reverse(), 'a', 0)).toEqual(a);
    expect([...a].sort()).toEqual([...ids].sort());
    expect(ponderOrder(ids, 'a', 1)).not.toEqual(a);
    expect(ponderOrder(ids, 'b', 0)).not.toEqual(a);
  });
  it('steps over cards that may not be shown, both ways', () => {
    const order = ['a', 'b', 'c', 'd', 'e'];
    const ok = new Set(['b', 'e']);
    expect(findFrom(order, ok, 0, 1)).toBe(1);
    const first = { ...PONDER_START, index: 1 };
    const second = nextPlace(order, ok, first);
    expect(second.index).toBe(4);
    expect(prevPlace(order, ok, second)?.index).toBe(1);
    expect(prevPlace(order, ok, first)).toBeNull();
  });
  it('shuffles again at the end', () => {
    expect(nextPlace(['a', 'b'], new Set(['a']), { ...PONDER_START, index: 0 })).toEqual({ ...PONDER_START, shuffleN: 1, index: 0 });
    expect(nextPlace([], new Set(), PONDER_START).shuffleN).toBe(1);
  });
});

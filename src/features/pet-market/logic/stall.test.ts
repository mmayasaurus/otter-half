import { describe, expect, it } from 'vitest';
import { canAskFresh, splitStall, stallPages, stallTables, unionSeen } from './stall';
import { TEST_CATALOG, slots } from './testing';
import type { Catalog } from './types';

const day = '2026-01-14';
const two = ['a', 'b'];

describe('tables out', () => {
  it('counts one table plus one per current member who asked', () => {
    expect(stallPages(undefined, two)).toBe(1);
    expect(stallPages({ day }, two)).toBe(1);
    expect(stallPages({ day, fresh: { a: 1 } }, two)).toBe(2);
    expect(stallPages({ day, fresh: { a: 1, b: 2 } }, two)).toBe(3);
    expect(stallPages({ day, fresh: { a: 1, gone: 2 } }, two)).toBe(2);
    expect(stallPages({ day, fresh: { a: 1, b: 2, c: 3 } }, ['a', 'b', 'c'])).toBe(3);
    expect(stallPages({ day, fresh: { a: 1, gone: 3 } }, ['a'])).toBe(2);
  });
  it('lets each member ask once', () => {
    expect(canAskFresh(undefined, 'a', two)).toBe(true);
    expect(canAskFresh({ day, fresh: { a: 1 } }, 'a', two)).toBe(false);
    expect(canAskFresh({ day, fresh: { b: 1 } }, 'a', two)).toBe(true);
    expect(canAskFresh({ day, fresh: { a: 1, b: 1 } }, 'a', two)).toBe(false);
    expect(canAskFresh({ day, fresh: { a: 1, b: 1 } }, 'c', ['a', 'b', 'c'])).toBe(false);
  });
});

describe('what lies on them', () => {
  const big: Catalog = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`t${i}`, { ...TEST_CATALOG.stool!, id: `t${i}` }]));
  // like the kit: slot 8 is the same in every reshuffle, and neighbours overlap
  const deal = (r: number) => slots(...Array.from({ length: 7 }, (_, i) => `t${(r * 5 + i) % 39}`), 't39');

  it('keeps the first table exactly as dealt', () => {
    expect(stallTables(deal, 1, big)).toEqual([deal(0)]);
  });
  it('never repeats an item, and adding a table leaves the earlier ones alone', () => {
    const three = stallTables(deal, 3, big);
    const ids = three.flat().map((s) => s.itemId);
    expect(three.map((t) => t.length)).toEqual([8, 8, 8]);
    expect(new Set(ids).size).toBe(24);
    expect(stallTables(deal, 2, big)).toEqual(three.slice(0, 2));
  });
  it('copes with a catalog of ten and drops what is unknown or has no price', () => {
    const ten: Catalog = Object.fromEntries(Object.entries(big).slice(0, 10));
    const small = stallTables((r) => slots(...Array.from({ length: 8 }, (_, i) => `t${(r + i) % 10}`)), 3, ten);
    expect(small.map((t) => t.length)).toEqual([8, 2, 0]);
    expect(stallTables(() => slots('stool', 'nobody', 'feather', 'toString'), 1, TEST_CATALOG)).toEqual([slots('stool')]);
  });
  it('splits the sides in order', () => {
    expect(splitStall(slots('stool', 'scarf', 'lamp', 'hat'), TEST_CATALOG)).toEqual({ quill: slots('scarf', 'hat'), marigold: slots('stool', 'lamp') });
    expect(splitStall(slots('scarf', 'hat'), TEST_CATALOG).marigold).toEqual([]);
    expect(splitStall([], TEST_CATALOG)).toEqual({ quill: [], marigold: [] });
    expect(splitStall(slots('nobody'), TEST_CATALOG)).toEqual({ quill: [], marigold: [] });
  });
  it('stores seen ids once, and only when something is new', () => {
    expect(unionSeen(undefined, [slots('a', 'b')])).toEqual(['a', 'b']);
    expect(unionSeen(['b', 'a'], [slots('a', 'b')])).toBeNull();
    expect(unionSeen(['a', 'b'], [slots('a', 'b'), slots('c')])).toEqual(['a', 'b', 'c']);
    expect(unionSeen(['a', 'b', 'c'], [slots('a', 'b')])).toBeNull();
  });
});

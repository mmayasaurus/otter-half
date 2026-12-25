import { describe, expect, it } from 'vitest';
import { comparePos, keyAt, keyBetween, keysBetween, sortByPos } from './keys';

function seeded(seed: number): (max: number) => number {
  let a = seed;
  return (max) => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return Math.floor((a / 4294967296) * max);
  };
}
const ascending = (keys: string[]) => keys.every((k, i) => i === 0 || keys[i - 1] < k);

describe('keyBetween', () => {
  it.each([
    [null, null, 'a0'], ['a0', null, 'a1'], ['az', null, 'b00'], ['a0V', null, 'a1'], [null, 'a0V', 'a0'], [null, 'a0', 'Zz'],
    [null, 'Zz', 'Zy'], ['a0', 'a1', 'a0V'], ['a0', 'a0V', 'a0G'], ['a0V', 'a1', 'a0l'], ['a0G', 'a0V', 'a0O'], ['a1', 'a3', 'a2'],
    ['Zz', 'a0', 'ZzV'],
  ])('%s … %s → %s', (a, b, want) => expect(keyBetween(a, b)).toBe(want));

  it('refuses malformed and misordered keys', () => {
    for (const [a, b] of [['a1', 'a1'], ['a2', 'a1'], ['a00', null], ['a0V0', null], ['b0', null], ['', null], ['a', null], ['a-', null], ['00', null]] as const) {
      expect(() => keyBetween(a, b)).toThrow(RangeError);
    }
  });
  it('stays short for 1 000 appends and prepends', () => {
    let up = 'a0';
    let down = 'a0';
    for (let i = 0; i < 1000; i++) {
      const u = keyBetween(up, null);
      const d = keyBetween(null, down);
      expect(u > up && d < down).toBe(true);
      expect(Math.max(u.length, d.length)).toBeLessThanOrEqual(3);
      up = u;
      down = d;
    }
  });
  it('stays sorted, unique and short over 2 000 random inserts', () => {
    const pick = seeded(11);
    const keys: string[] = [];
    for (let i = 0; i < 2000; i++) {
      const at = pick(keys.length + 1);
      keys.splice(at, 0, keyBetween(keys[at - 1] ?? null, keys[at] ?? null));
    }
    expect(ascending(keys)).toBe(true);
    expect(Math.max(...keys.map((k) => k.length))).toBeLessThanOrEqual(8);
  });
  it('grows only slowly when every insert lands in the same gap', () => {
    let hi = 'a1';
    for (let i = 0; i < 1000; i++) {
      const k = keyBetween('a0', hi);
      expect(k > 'a0' && k < hi).toBe(true);
      hi = k;
    }
    expect(hi.length).toBeLessThanOrEqual(210);
  });
});

describe('keysBetween', () => {
  it('matches the documented examples', () => {
    expect(keysBetween('a0', 'a1', 0)).toEqual([]);
    expect(keysBetween(null, null, 5)).toEqual(['a0', 'a1', 'a2', 'a3', 'a4']);
    expect(keysBetween(null, 'a0', 3)).toEqual(['Zx', 'Zy', 'Zz']);
    expect(keysBetween('a0', 'a1', 3)).toEqual(['a0G', 'a0V', 'a0l']);
    expect(() => keysBetween('a1', 'a1', 0)).toThrow(RangeError);
    expect(() => keysBetween(null, null, -1)).toThrow(RangeError);
  });
  it('fills a closed gap in order', () => {
    const keys = keysBetween('a0', 'a1', 100);
    expect(ascending(['a0', ...keys, 'a1'])).toBe(true);
    expect(Math.max(...keys.map((k) => k.length))).toBeLessThanOrEqual(5);
  });
});

describe('display order', () => {
  it('breaks ties by id and puts broken keys last', () => {
    const rows = [{ id: 'z' }, { id: 'b', pos: 'a1' }, { id: 'a', pos: 'a1' }, { id: 'c', pos: 'Zz' }, { id: 'y', pos: 'a00' }];
    expect(sortByPos(rows).map((r) => r.id)).toEqual(['c', 'a', 'b', 'y', 'z']);
    expect(rows[0].id).toBe('z');
    expect(comparePos({ id: 'a', pos: 'Zz' }, { id: 'a', pos: 'a0' })).toBeLessThan(0);
    expect(comparePos({ id: 'a', pos: 'a0' }, { id: 'a', pos: 'a0' })).toBe(0);
  });
});

describe('keyAt', () => {
  const rows = (...pos: string[]) => pos.map((p, i) => ({ id: `r${i}`, pos: p }));
  /** Applies keys and fixes and returns every position in the intended display order. */
  const apply = (sorted: { id: string; pos: string }[], index: number, count?: number) => {
    const { keys, fixes } = keyAt(sorted, index, count);
    const fixed = sorted.map((r) => fixes.find((f) => f.id === r.id) ?? r).map((r) => r.pos);
    fixed.splice(index, 0, ...keys);
    return { keys, fixes, order: fixed };
  };
  it('needs no fixes between different keys or at the ends', () => {
    const list = rows('a0', 'a1', 'a2');
    for (let i = 0; i <= 3; i++) {
      const r = apply(list, i, 2);
      expect(r.fixes).toEqual([]);
      expect(ascending(r.order)).toBe(true);
    }
    expect(keyAt([], 0)).toEqual({ keys: ['a0'], fixes: [] });
  });
  it('re-keys the rest of a group of equal keys', () => {
    for (const list of [rows('a0', 'a1', 'a1', 'a1', 'a2'), rows('a0', 'a1', 'a1', 'a1')]) {
      const r = apply(list, 2);
      expect(r.fixes.map((f) => f.id)).toEqual(['r2', 'r3']);
      expect(ascending(r.order)).toBe(true);
      expect(apply(list, 1).fixes).toEqual([]);
    }
  });
  it('rejects a bad index and an unsorted list', () => {
    expect(() => keyAt(rows('a0'), 2)).toThrow(RangeError);
    expect(() => keyAt(rows('a0'), -1)).toThrow(RangeError);
    expect(() => keyAt(rows('a1', 'a0'), 1)).toThrow(RangeError);
  });
});

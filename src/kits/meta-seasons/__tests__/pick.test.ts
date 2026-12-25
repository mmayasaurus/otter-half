import { describe, expect, it } from 'vitest';
import { rankSeasonal } from '../pick';

type Item = { id: number; tags?: string[] };
const strong = new Set(['snow', 'slides']);
const soft = new Set(['winter', 'cozy']);
const none = { strong: new Set<string>(), soft: new Set<string>() };
const pool: Item[] = [
  { id: 1 }, { id: 2, tags: ['winter'] }, { id: 3, tags: ['snow'] }, { id: 4, tags: [] }, { id: 5, tags: ['winter', 'cozy'] },
  { id: 6, tags: ['snow', 'slides'] }, { id: 7, tags: ['summer'] }, { id: 8 }, { id: 9, tags: ['cozy'] }, { id: 10 },
];
const ids = (l: Item[]) => l.map((x) => x.id);

describe('rankSeasonal', () => {
  it('returns a permutation when n is omitted', () => {
    for (let s = 0; s < 50; s++) {
      const out = rankSeasonal(pool, { strong, soft }, `s${s}`);
      expect([...ids(out)].sort((a, b) => a - b)).toEqual(ids(pool));
      expect(ids(out).slice(0, 2)).toEqual([6, 3]); // two strong tags beat one
      expect(ids(out)[2]).toBe(5); // two soft tags beat one
    }
  });
  it('is deterministic for a seed and varies between seeds', () => {
    const run = (seed: string) => ids(rankSeasonal(pool, { strong, soft }, seed, 6));
    expect(run('a')).toEqual(run('a'));
    expect(new Set(Array.from({ length: 30 }, (_, i) => run(`v${i}`).join())).size).toBeGreaterThan(10);
  });
  it('puts any strong match first and never repeats an item', () => {
    for (let n = 1; n < 10; n++) {
      const out = ids(rankSeasonal(pool, { strong, soft }, `n${n}`, n));
      expect(out).toHaveLength(n);
      expect(new Set(out).size).toBe(n);
      expect(out[0]).toBe(6);
    }
  });
  it('picks a soft match about half the time for n = 1', () => {
    // two soft items in a large pool, so the fill rarely lands on one by chance
    const big: Item[] = Array.from({ length: 200 }, (_, id) => ({ id, tags: id < 2 ? ['winter'] : undefined }));
    let hits = 0;
    for (let s = 0; s < 1000; s++) if (rankSeasonal(big, { strong, soft }, `seed-${s}`, 1)[0].id < 2) hits++;
    expect(hits).toBeGreaterThan(440);
    expect(hits).toBeLessThan(570);
  });
  it('honours share, clamped', () => {
    const p: Item[] = Array.from({ length: 40 }, (_, id) => ({ id, tags: id < 20 ? ['winter'] : undefined }));
    const matches = (share: number) => rankSeasonal(p, { strong, soft }, 'q', 10, { share }).filter((x) => x.id < 20).length;
    expect(matches(1)).toBe(10);
    expect(matches(7)).toBe(10);
    const zero = rankSeasonal(p, { strong, soft }, 'q', 10, { share: -3 });
    expect(zero).toHaveLength(10);
  });
  it('keeps the pool order inside each group with keepOrder', () => {
    expect(ids(rankSeasonal(pool, { strong, soft }, 'x', undefined, { keepOrder: true }))).toEqual([3, 6, 2, 5, 9, 1, 4, 7, 8, 10]);
    expect(ids(rankSeasonal(pool, none, 'x', undefined, { keepOrder: true }))).toEqual(ids(pool));
    expect(ids(rankSeasonal(pool, none, 'x', 3, { keepOrder: true }))).toEqual([1, 2, 3]);
  });
  it('is the plain seeded order without matches, and copes with odd input', () => {
    const a = rankSeasonal(pool, none, 'z');
    expect([...ids(a)].sort((x, y) => x - y)).toEqual(ids(pool));
    expect(ids(a)).not.toEqual(ids(pool));
    for (const n of [0, -2, Number.NaN]) expect(rankSeasonal(pool, { strong, soft }, 'z', n)).toEqual([]);
    expect(rankSeasonal([], { strong, soft }, 'z', 3)).toEqual([]);
    expect(rankSeasonal(pool, { strong, soft }, 'z', 99)).toHaveLength(10);
  });
  it('does not change the pool', () => {
    const copy = [...pool];
    rankSeasonal(pool, { strong, soft }, 'm', 4);
    expect(pool).toEqual(copy);
  });
});

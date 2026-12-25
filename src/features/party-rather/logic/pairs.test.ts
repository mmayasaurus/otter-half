import { describe, expect, it } from 'vitest';
import { POOLS } from '../content/pools';
import { fencedPools, generatePairs, pairKey } from './pairs';
import type { SplitPair } from './types';

const many = <T,>(n: number, f: (seed: string) => T): T[] => Array.from({ length: n }, (_, i) => f(`seed-${i}`));
const sides = (ps: SplitPair[]): string[] => ps.flatMap((p) => [p.l, p.r]);

describe('generatePairs', () => {
  it('deals twenty fair pairs from twenty different pools', () => {
    for (const ps of many(60, (s) => generatePairs(s, POOLS))) {
      expect(ps).toHaveLength(20);
      expect(new Set(ps.map((p) => p.pool)).size).toBe(20);
      expect(new Set(sides(ps)).size).toBe(40);
      for (const p of ps) {
        const pool = POOLS.find((x) => x.id === p.pool)!;
        expect(p.l.startsWith(`${p.pool}.`) && p.r.startsWith(`${p.pool}.`)).toBe(true);
        expect(pool.items[Number(p.l.split('.')[1])]).toBe(p.lt);
        expect(pool.items[Number(p.r.split('.')[1])]).toBe(p.rt);
        expect(p.title).toBe(pool.title);
      }
    }
  });
  it('is the same on both phones and different every time', () => {
    expect(generatePairs('x', POOLS)).toEqual(generatePairs('x', [...POOLS].reverse()));
    expect(generatePairs('x', POOLS)).not.toEqual(generatePairs('y', POOLS));
  });
  it('gives two pairs each from exactly ten pools, never twice in a row', () => {
    for (const ps of many(40, (s) => generatePairs(s, POOLS.slice(0, 10)))) {
      const count = new Map<string, number>();
      ps.forEach((p) => count.set(p.pool, (count.get(p.pool) ?? 0) + 1));
      expect([...count.values()]).toEqual(Array(10).fill(2));
      expect(new Set(sides(ps)).size).toBe(40);
      ps.forEach((p, i) => { if (i) expect(p.pool).not.toBe(ps[i - 1]!.pool); });
    }
  });
  it('stops early only when nothing is left', () => {
    expect(generatePairs('x', POOLS.slice(0, 2))).toHaveLength(12);
    expect(generatePairs('x', [])).toEqual([]);
  });
  it('leaves out fenced pools and carries topics', () => {
    const exclude = fencedPools(POOLS, new Set(['work'] as const));
    expect([...exclude]).toEqual(['jobs']);
    expect(many(40, (s) => generatePairs(s, POOLS, { excludePools: exclude })).flat().some((p) => p.pool === 'jobs')).toBe(false);
    const job = many(40, (s) => generatePairs(s, POOLS)).flat().find((p) => p.pool === 'jobs');
    expect(job?.topics).toEqual(['work']);
  });
  it('avoids recent pairs when it can', () => {
    let hits = 0;
    for (const s of many(60, String)) {
      const before = generatePairs(s, POOLS);
      const recentKeys = new Set(before.map(pairKey));
      hits += generatePairs(s, POOLS, { recentKeys }).filter((p) => recentKeys.has(pairKey(p))).length;
    }
    expect(hits).toBe(0);
    const tiny = [{ id: 'p', title: 'P', talk: 't', items: ['a', 'b'] }];
    const only = generatePairs('z', tiny);
    expect(generatePairs('z', tiny, { recentKeys: new Set(only.map(pairKey)) })).toHaveLength(1);
  });
  it('uses both sides, and the key ignores them', () => {
    const lowerLeft = many(30, (s) => generatePairs(s, POOLS)).flat().map((p) => Number(p.l.split('.')[1]) < Number(p.r.split('.')[1]));
    const share = lowerLeft.filter(Boolean).length / lowerLeft.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
    expect(pairKey({ pool: 'x', l: 'x.10', r: 'x.2' })).toBe('x:x.2~x.10');
    expect(pairKey({ pool: 'x', l: 'x.2', r: 'x.10' })).toBe('x:x.2~x.10');
  });
});

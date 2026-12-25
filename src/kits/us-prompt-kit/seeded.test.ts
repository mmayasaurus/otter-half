import { describe, expect, it } from 'vitest';
import { hash32, mulberry32, seeded } from './seeded';

describe('seeded', () => {
  it('hashes with FNV-1a 32', () => {
    expect(hash32('')).toBe(0x811c9dc5);
    expect(hash32('a')).toBe(0xe40c292c);
    expect(hash32('foobar')).toBe(0xbf9cf968);
  });

  it('is deterministic and stays inside [0, 1)', () => {
    const a = seeded('tide');
    const b = seeded('tide');
    for (let i = 0; i < 1000; i++) {
      const x = a.next();
      expect(x).toBe(b.next());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  it('picks by floor(next * length) and spreads over the list', () => {
    const list = ['a', 'b', 'c', 'd'];
    expect(seeded('x').pick(list)).toBe(list[Math.floor(seeded('x').next() * 4)]);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) {
      const v = seeded(`s${i}`).pick(list);
      counts[v] = (counts[v] ?? 0) + 1;
    }
    for (const v of list) expect(counts[v]).toBeGreaterThan(800);
    expect(() => seeded('x').pick([])).toThrow();
  });

  it('shuffles a copy', () => {
    const list = [0, 1, 2, 3, 4, 5, 6];
    const out = seeded('week').shuffle(list);
    expect(list).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(out.slice().sort()).toEqual(list);
    expect(seeded('week').shuffle(list)).toEqual(out);
  });
});

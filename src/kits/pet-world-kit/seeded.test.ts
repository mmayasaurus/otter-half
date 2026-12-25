import { describe, expect, it } from 'vitest';
import { hash, rng, weightedPick } from './seeded';

describe('seeded', () => {
  it('repeats itself exactly and differs by seed', () => {
    const draw = (seed: string): number[] => { const r = rng(seed); return Array.from({ length: 20 }, () => r.next()); };
    expect(draw('a')).toEqual(draw('a'));
    expect(draw('a')).not.toEqual(draw('b'));
    expect(draw('a').every((n) => n >= 0 && n < 1)).toBe(true);
    expect(hash('')).toBeGreaterThanOrEqual(0);
  });

  it('is pinned, so that a stored seed means the same thing for ever', () => {
    expect([hash('otter'), hash('raft')]).toMatchInlineSnapshot(`
      [
        100818881,
        1276286540,
      ]
    `);
    const r = rng('voyage-1');
    expect([r.int(1, 1000), r.int(1, 1000), r.int(1, 1000)]).toMatchInlineSnapshot(`
      [
        715,
        7,
        877,
      ]
    `);
  });

  it('forks independently of what was drawn before', () => {
    const one = rng('s');
    const two = rng('s');
    one.next(); one.next();
    expect(one.fork('x').next()).toBe(two.fork('x').next());
    expect(one.fork('x').next()).not.toBe(one.fork('y').next());
  });

  it('spreads evenly and shuffles without losing anything', () => {
    const r = rng('spread');
    const seen = Array.from({ length: 6 }, () => 0);
    for (let i = 0; i < 6000; i++) seen[r.int(0, 5)]!++;
    expect(Math.min(...seen)).toBeGreaterThan(850);
    expect(r.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(() => r.pick([])).toThrow();
  });

  it('picks by weight, ignoring nonsense weights', () => {
    const r = rng('w');
    const seen = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 4000; i++) seen[weightedPick(['a', 'b', 'c'] as const, [3, 1, Number.NaN], r)]++;
    expect(seen.c).toBe(0);
    expect(seen.a / seen.b).toBeGreaterThan(2.5);
    expect(seen.a / seen.b).toBeLessThan(3.6);
    expect(['x', 'y']).toContain(weightedPick(['x', 'y'], [0, -1], r));
  });
});

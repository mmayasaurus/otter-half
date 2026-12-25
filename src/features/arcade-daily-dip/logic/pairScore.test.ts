import { describe, expect, it } from 'vitest';
import { bandFromKit, halfScore, pairScore, parBandFor, tideBand, TIDE_BAND_NAMES } from './pairScore';

describe('worked examples from spec 4.5', () => {
  it('points, higher, 3,000 / 15,000', () => {
    const band = { shallow: 3000, deep: 15000 };
    const a = halfScore(12400, band);
    const b = halfScore(11900, band);
    expect([a, b]).toEqual([84, 81]);
    expect(pairScore(a, b)).toBe(83);
    expect(tideBand(83)).toBe('high-tide');
  });
  it('ms, lower, 300,000 / 90,000', () => {
    const band = { shallow: 300000, deep: 90000 };
    const a = halfScore(142300, band);
    const b = halfScore(240000, band);
    expect([a, b]).toEqual([81, 46]);
    expect(pairScore(a, b)).toBe(67);
    expect(tideBand(67)).toBe('high-tide');
  });
  it('moves, lower, 45 / 22', () => {
    const band = { shallow: 45, deep: 22 };
    const a = halfScore(22, band);
    const b = halfScore(60, band);
    expect([a, b]).toEqual([100, 10]);
    expect(pairScore(a, b)).toBe(64);
    expect(tideBand(64)).toBe('swell');
  });
  it('stones, higher, 6 / 30', () => {
    const band = { shallow: 6, deep: 30 };
    expect(halfScore(6, band)).toBe(25);
    expect(pairScore(25, 25)).toBe(25);
    expect(tideBand(25)).toBe('ripple');
  });
  it('deep === shallow → 50 each, a swell', () => {
    const band = { shallow: 100, deep: 100 };
    expect(halfScore(1, band)).toBe(50);
    expect(halfScore(99999, band)).toBe(50);
    expect(pairScore(50, 50)).toBe(50);
    expect(tideBand(50)).toBe('swell');
  });
});

describe('halfScore', () => {
  it('clamps at 10 and at 100 in the higher-is-better direction', () => {
    const band = { shallow: 3000, deep: 15000 };
    expect(halfScore(0, band)).toBe(10);
    expect(halfScore(-500, band)).toBe(10);
    expect(halfScore(15000, band)).toBe(100);
    expect(halfScore(9_000_000, band)).toBe(100);
  });
  it('clamps at 10 and at 100 in the lower-is-better direction', () => {
    const band = { shallow: 300000, deep: 90000 };
    expect(halfScore(90000, band)).toBe(100);
    expect(halfScore(1000, band)).toBe(100);
    expect(halfScore(3_600_000, band)).toBe(10);
  });
  it('maps shallow to 25 and the midpoint to 63 (rounded)', () => {
    expect(halfScore(3000, { shallow: 3000, deep: 15000 })).toBe(25);
    expect(halfScore(9000, { shallow: 3000, deep: 15000 })).toBe(63);
    expect(halfScore(300000, { shallow: 300000, deep: 90000 })).toBe(25);
  });
  it('always returns an integer in 10..100', () => {
    const band = { shallow: 60, deep: 32 };
    for (let s = 0; s <= 120; s++) {
      const h = halfScore(s, band);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(10);
      expect(h).toBeLessThanOrEqual(100);
    }
    expect(halfScore(Number.NaN, band)).toBe(10);
  });
  it('is monotonic in the right direction', () => {
    const up = { shallow: 400, deep: 2500 };
    const down = { shallow: 240000, deep: 75000 };
    for (let i = 0; i < 40; i++) {
      expect(halfScore(i * 100 + 100, up)).toBeGreaterThanOrEqual(halfScore(i * 100, up));
      expect(halfScore(i * 10000, down)).toBeGreaterThanOrEqual(halfScore(i * 10000 + 10000, down));
    }
  });
});

describe('pairScore', () => {
  it('is symmetric', () => {
    for (const [a, b] of [[10, 100], [84, 81], [25, 77], [50, 50], [33, 34]] as const) {
      expect(pairScore(a, b)).toBe(pairScore(b, a));
    }
  });
  it('weights the stronger dip 6 to 4 and stays between the halves', () => {
    expect(pairScore(100, 10)).toBe(64);
    expect(pairScore(100, 100)).toBe(100);
    expect(pairScore(10, 10)).toBe(10);
    for (let a = 10; a <= 100; a += 9) {
      for (let b = 10; b <= 100; b += 7) {
        const p = pairScore(a, b);
        expect(p).toBeGreaterThanOrEqual(Math.min(a, b));
        expect(p).toBeLessThanOrEqual(Math.max(a, b));
      }
    }
  });
});

describe('tideBand', () => {
  it('has edges at 39/40, 64/65 and 84/85', () => {
    expect(tideBand(10)).toBe('ripple');
    expect(tideBand(39)).toBe('ripple');
    expect(tideBand(40)).toBe('swell');
    expect(tideBand(64)).toBe('swell');
    expect(tideBand(65)).toBe('high-tide');
    expect(tideBand(84)).toBe('high-tide');
    expect(tideBand(85)).toBe('spring-tide');
    expect(tideBand(100)).toBe('spring-tide');
  });
  it('has a display name for every band', () => {
    expect(TIDE_BAND_NAMES).toEqual({
      ripple: 'Ripple', swell: 'Swell', 'high-tide': 'High tide', 'spring-tide': 'Spring tide',
    });
  });
});

describe('parBandFor', () => {
  it('finds a rated daily variant', () => {
    expect(parBandFor('arcade-tidestack', 'sprint')).toEqual({ shallow: 3000, deep: 15000 });
    expect(parBandFor('arcade-cairn', 'height')).toEqual({ shallow: 6, deep: 30 });
  });
  it('returns undefined for an unrated or unknown variant', () => {
    expect(parBandFor('arcade-tidestack', 'endless')).toBeUndefined();
    expect(parBandFor('arcade-memory-mosaic', 'anything')).toBeUndefined();
    expect(parBandFor('toString', 'x')).toBeUndefined();
    expect(parBandFor('', '')).toBeUndefined();
  });
});

describe('bandFromKit', () => {
  it('maps the kit band names onto this module\'s', () => {
    expect(bandFromKit('ripple')).toBe('ripple');
    expect(bandFromKit('swell')).toBe('swell');
    expect(bandFromKit('wave')).toBe('high-tide');
    expect(bandFromKit('spring-tide')).toBe('spring-tide');
    expect(bandFromKit('tsunami')).toBeUndefined();
  });
});

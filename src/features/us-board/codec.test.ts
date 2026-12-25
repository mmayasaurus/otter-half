import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { decodePoints, encodePoints } from './codec';

describe('codec', () => {
  it('writes the four vectors of the spec', () => {
    expect(encodePoints([{ x: 0, y: 0 }])).toBe('AAAA');
    expect(encodePoints([{ x: 1000, y: 1250 }])).toBe('u46m');
    expect(encodePoints([{ x: 500, y: 625 }])).toBe('XcdT');
    expect(encodePoints([{ x: 0, y: 0 }, { x: 1000, y: 1250 }])).toBe('AAAAu46m');
  });
  it('round-trips within a third of a unit', () => {
    const r = rng('codec');
    const points = Array.from({ length: 200 }, () => ({ x: r.range(0, 1000), y: r.range(0, 1250) }));
    const text = encodePoints(points);
    expect(text).toHaveLength(800);
    decodePoints(text).forEach((p, i) => {
      expect(Math.abs(p.x - points[i].x)).toBeLessThanOrEqual(1 / 3);
      expect(Math.abs(p.y - points[i].y)).toBeLessThanOrEqual(1 / 3);
    });
  });
  it('clamps what lies outside the sheet', () => {
    expect(encodePoints([{ x: -40, y: 9999 }])).toBe(encodePoints([{ x: 0, y: 1250 }]));
    expect(encodePoints([{ x: Number.NaN, y: 0 }])).toBe('AAAA');
  });
  it('takes empty, cut-off and foreign text', () => {
    expect(encodePoints([])).toBe('');
    expect(decodePoints('')).toEqual([]);
    expect(decodePoints('AAAAu4')).toEqual([{ x: 0, y: 0 }]);
    expect(decodePoints('AAAA!!!!')).toEqual([{ x: 0, y: 0 }]);
  });
});

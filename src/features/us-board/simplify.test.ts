import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { encodePoints } from './codec';
import { MAX_POINTS, simplifyStroke } from './simplify';
import type { Pt } from './types';

const segment = (p: Pt, a: Pt, b: Pt): number => {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y));
};
const offLine = (p: Pt, line: Pt[]): number => Math.min(...line.slice(1).map((b, i) => segment(p, line[i], b)));

describe('simplifyStroke', () => {
  it('reduces a straight run to its ends', () => {
    expect(simplifyStroke(Array.from({ length: 50 }, (_, i) => ({ x: i * 10, y: i * 5 })))).toEqual([{ x: 0, y: 0 }, { x: 490, y: 245 }]);
  });
  it('keeps the corner of an L', () => {
    const down = Array.from({ length: 20 }, (_, i) => ({ x: 100, y: i * 10 }));
    const across = Array.from({ length: 20 }, (_, i) => ({ x: 110 + i * 10, y: 190 }));
    expect(simplifyStroke([...down, ...across])).toEqual([{ x: 100, y: 0 }, { x: 100, y: 190 }, { x: 300, y: 190 }]);
  });
  it('keeps a 1,000-point circle round in at most 200 points', () => {
    const circle = Array.from({ length: 1000 }, (_, i) => ({ x: 500 + 300 * Math.cos((i / 999) * 2 * Math.PI), y: 600 + 300 * Math.sin((i / 999) * 2 * Math.PI) }));
    const out = simplifyStroke(circle);
    expect(out.length).toBeLessThanOrEqual(MAX_POINTS);
    expect(Math.max(...circle.map((p) => offLine(p, out)))).toBeLessThanOrEqual(6);
  });
  it('caps even a wild scribble and keeps both ends', () => {
    const r = rng('scribble');
    const wild = Array.from({ length: 4000 }, () => ({ x: r.range(0, 1000), y: r.range(0, 1250) }));
    const out = simplifyStroke(wild);
    expect(out.length).toBeLessThanOrEqual(MAX_POINTS);
    expect(out[0]).toEqual(wild[0]);
    expect(out.at(-1)).toEqual(wild.at(-1));
    expect(encodePoints(out).length).toBeLessThanOrEqual(800);
  });
  it('leaves a dot a dot, and nothing nothing', () => {
    expect(simplifyStroke([{ x: 3, y: 4 }])).toEqual([{ x: 3, y: 4 }]);
    expect(simplifyStroke([])).toEqual([]);
  });
});

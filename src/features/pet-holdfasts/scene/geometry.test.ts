import { describe, expect, it } from 'vitest';
import { blades, bulbs, matWidth, placeStalks, sceneHeight, stipe } from './geometry';

describe('the garden plan', () => {
  it('keeps the scene between 340 and 520 px', () => {
    expect([400, 780, 1200].map(sceneHeight)).toEqual([340, 437, 520]);
  });
  it('widens the Float and never beyond the twelfth', () => {
    expect(matWidth(0, 100)).toBeCloseTo(28);
    expect(matWidth(3, 100)).toBeCloseTo(46);
    expect(matWidth(40, 100)).toBe(matWidth(12, 100));
  });
  it('puts six in front and the rest behind, all inside the picture', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `i${String(11 - i).padStart(2, '0')}`);
    const places = placeStalks(ids, 360, 400);
    expect(places.map((p) => p.id)).toEqual([...ids].sort());
    expect(places.filter((p) => p.row === 'front')).toHaveLength(6);
    expect(places[6]).toMatchObject({ scale: 0.8, opacity: 0.7, y: 0.88 * 400 - 14 });
    for (const p of places) expect(p.x > 20 && p.x < 340).toBe(true);
    const xs = places.map((p) => p.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(12);
    expect(placeStalks(['a'], 360, 400)[0].x).toBe(180);
  });
  it('grows a stalk to its height, and lays the top along the water in the canopy', () => {
    const s = stipe('i1', 200, false);
    expect(s.tip.y).toBe(-200);
    expect(s.at(1)).toEqual(s.tip);
    const c = stipe('i1', 280, true, 1);
    expect(c.tip.x).toBeGreaterThan(40);
    expect(Math.min(...[0.2, 0.5, 0.9, 1].map((t) => c.at(t).y))).toBeGreaterThanOrEqual(-280);
  });
  it('draws a blade every 28 px and at most eight bulbs', () => {
    const s = stipe('i1', 140, false);
    expect(blades('i1', s, 140)).toHaveLength(5);
    expect(blades('i1', s, 10)).toHaveLength(0);
    expect(bulbs(s, 30)).toHaveLength(8);
    expect(bulbs(s, 0)).toHaveLength(0);
  });
});

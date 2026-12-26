import { describe, expect, it } from 'vitest';
import { REED_MAX, monthGrid, reedFor, reedX, reedsFor } from './reeds';

describe('the reed bed', () => {
  it('grows the same reed for the same page, inside its limits', () => {
    for (let i = 0; i < 200; i++) {
      const r = reedFor(`page${i}`, 'one');
      expect(r).toEqual(reedFor(`page${i}`, 'one'));
      expect(r.height >= 40 && r.height <= 72 && Math.abs(r.lean) <= 6 && Math.abs(r.jitter) <= 6).toBe(true);
    }
    expect((['prompt', 'free', 'one', 'rinse'] as const).map((k) => reedFor('x', k).head)).toEqual(['cattail', 'plume', 'flower', 'leaf']);
  });
  it('draws the newest forty, in the order they were written, inside the bank', () => {
    const pages = Array.from({ length: 50 }, (_, i) => ({ id: `p${String(i).padStart(2, '0')}`, kind: 'free' as const }));
    const reeds = reedsFor([...pages].reverse());
    expect(reeds).toHaveLength(REED_MAX);
    expect([reeds[0].id, reeds[39].id]).toEqual(['p10', 'p49']);
    reeds.forEach((r, i) => expect(reedX(i, 40, r.jitter, 320) >= 16 && reedX(i, 40, r.jitter, 320) <= 304).toBe(true));
  });
  it('lays out a month from any first weekday', () => {
    const monday = monthGrid('2026-12', 1);
    expect(monday[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(monday.at(-1)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
    expect(monthGrid('2026-12', 0)[0].filter(Boolean)).toHaveLength(5);
    expect(monthGrid('2027-02', 1)).toHaveLength(4);
  });
});

import { describe, expect, it } from 'vitest';
import { bottleCopy, TOUCH_ORDER } from '../logic';

describe('bottleCopy', () => {
  it('gives a title and a many-line for every touch, within 60 characters', () => {
    const me = 'Maximiliana-Josephin';
    for (const touch of TOUCH_ORDER) {
      for (let d = 1; d <= 28; d += 1) {
        const c = bottleCopy(touch, `2026-02-${String(d).padStart(2, '0')}`, { me });
        expect(c.title).toContain(me);
        expect(c.title.length).toBeLessThanOrEqual(60);
        expect(c.titleMany).toContain('{n}');
        expect(c.titleMany.length).toBeLessThanOrEqual(60);
      }
    }
  });
  it('is stable for a day, and its many-line is shared by every touch of the day', () => {
    expect(bottleCopy('coo', '2026-12-24', { me: 'Ana' })).toEqual(bottleCopy('coo', '2026-12-24', { me: 'Ana' }));
    expect(new Set(TOUCH_ORDER.map((t) => bottleCopy(t, '2026-12-24', { me: 'Ana' }).titleMany)).size).toBe(1);
  });
});

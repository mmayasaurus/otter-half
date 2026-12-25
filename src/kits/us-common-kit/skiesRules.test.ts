import { describe, expect, it } from 'vitest';
import { orbAt, showsTwoSkies } from './skiesRules';

describe('orbAt', () => {
  it('moves the sun left to right and highest at 13:00', () => {
    const [dawn, noon, dusk] = [orbAt(5, 0), orbAt(13, 0), orbAt(20, 59)];
    expect([dawn.body, noon.body, dusk.body]).toEqual(['sun', 'sun', 'sun']);
    expect(dawn.x).toBeLessThan(noon.x);
    expect(noon.x).toBeLessThan(dusk.x);
    expect(noon.y).toBeLessThan(dawn.y);
  });
  it('hands over to the moon at 21:00, across midnight, until 05:00', () => {
    expect(orbAt(21, 0)).toEqual({ body: 'moon', x: 14, y: 46 });
    expect(orbAt(1, 0)).toEqual({ body: 'moon', x: 45, y: 22 });
    expect(orbAt(4, 59).body).toBe('moon');
  });
  it('stays on the panel all day', () => {
    for (let h = 0; h < 24; h++) {
      const { x, y } = orbAt(h, 30);
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x).toBeLessThanOrEqual(80);
      expect(y).toBeGreaterThanOrEqual(20);
      expect(y).toBeLessThanOrEqual(50);
    }
  });
});

describe('showsTwoSkies', () => {
  it('needs apart mode or different clocks', () => {
    expect(showsTwoSkies(false, 0, 0)).toBe(false);
    expect(showsTwoSkies(false, 0, 60)).toBe(true);
    expect(showsTwoSkies(true, 0, null)).toBe(true);
    expect(showsTwoSkies(false, 0, null)).toBe(false);
  });
});

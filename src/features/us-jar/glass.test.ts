import { describe, expect, it } from 'vitest';
import { CARE_CURRENTS } from '@/kits/us-common-kit';
import { cssColor, glassFill, glassPath, glassPoints, PLAIN, plainTone, TONES, toneOf } from './glass';

describe('glass', () => {
  it('has a tone for every care current, and no more than the three plain ones besides', () => {
    expect(Object.keys(TONES).sort()).toEqual([...Object.keys(CARE_CURRENTS), ...PLAIN].sort());
  });
  it('colours by current, and otherwise by the piece itself', () => {
    expect(toneOf({ id: 'a', current: 'carried' })).toBe('carried');
    expect(toneOf({ id: 'a' })).toBe(plainTone('a'));
    expect(new Set(Array.from({ length: 60 }, (_, i) => plainTone(`p${i}`))).size).toBe(3);
  });
  it('is deeper and richer in Night Cove', () => {
    expect(cssColor('carried', 'light')).toBe('oklch(0.78 0.13 70)');
    expect(cssColor('carried', 'dark')).toBe('oklch(0.70 0.14 70)');
    expect(glassFill('carried')).toBe('light-dark(oklch(0.78 0.13 70), oklch(0.70 0.14 70))');
  });
  it('cuts the same outline from the same seed, tumbled within its circle', () => {
    expect(glassPath('a', 50)).toBe(glassPath('a', 50));
    expect(glassPath('a', 50)).not.toBe(glassPath('b', 50));
    expect(glassPath('a', 50)).toMatch(/^M[-\d. Q]+Z$/);
    for (const [x, y] of glassPoints('a')) {
      expect(Math.hypot(x, y)).toBeGreaterThanOrEqual(0.72 - 1e-9);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});

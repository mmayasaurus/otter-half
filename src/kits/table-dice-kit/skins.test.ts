import { describe, expect, it } from 'vitest';
import { DICE_SKINS, contrast, diceSkin } from './skins';

describe('dice skins', () => {
  it('has three, pebble first', () => {
    expect(DICE_SKINS.map((s) => s.id)).toEqual(['pebble', 'shell', 'seaglass']);
  });

  it('measures contrast the WCAG way', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  it.each(DICE_SKINS.map((s) => [s.id, s] as const))('%s pips are readable on its body and its shade', (_, s) => {
    expect(contrast(s.pip, s.body)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(s.pip, s.shade)).toBeGreaterThanOrEqual(4.5);
  });

  it('falls back to pebble', () => {
    expect(diceSkin('nonsense').id).toBe('pebble');
    expect(diceSkin('default').id).toBe('pebble');
    expect(diceSkin(undefined).id).toBe('pebble');
    expect(diceSkin('seaglass').name).toBe('Sea glass');
  });
});

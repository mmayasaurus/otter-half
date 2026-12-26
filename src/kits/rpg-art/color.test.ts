import { describe, expect, it } from 'vitest';
import { colorDistance, colorWord, fromOklch, hexToRgb, isHex, mix, oklab, oklch, rgbToHex } from './color';
import { FUR_PALETTES } from './look';

describe('colour', () => {
  it('round-trips hex, rgb and OKLCH', () => {
    for (const { main, accent, trim } of FUR_PALETTES) {
      for (const hex of [main, accent, trim]) {
        expect(rgbToHex(hexToRgb(hex))).toBe(hex);
        expect(fromOklch(...oklch(hex))).toBe(hex);
      }
    }
  });
  it('recognises only #RRGGBB', () => {
    expect(['#7A5236', '#ffffff'].every(isHex)).toBe(true);
    expect(['7A5236', '#FFF', 'teal', '', null, 5].some(isHex)).toBe(false);
  });
  it('mixes per channel', () => {
    expect(mix('#7A5236', '#1E1A22', 0.62)).toBe('#412F2A');
    expect(mix('#7A5236', '#1E1A22', 0.18)).toBe('#694832');
    expect(mix('#EFEADF', '#1E1A22', 0.62)).toBe('#6D696A');
    expect(mix('#EFEADF', '#1E1A22', 0.18)).toBe('#C9C5BD');
  });
  it('measures distance in OKLab', () => {
    expect(colorDistance('#7A5236', '#C2532B')).toBe(13.6);
    expect(colorDistance('#CDAE8C', '#DB9A12')).toBe(9.9);
    expect(colorDistance('#2F7F86', '#4F7A8C')).toBe(3.4);
    expect(colorDistance('#2F7F86', '#2F7F86')).toBe(0);
    expect(colorDistance('#000000', '#FFFFFF')).toBeCloseTo(100, 0);
    expect(oklab('#FFFFFF')[0]).toBeCloseTo(1, 3);
  });
  it('names the nearest word', () => {
    expect(colorWord('#7A5236')).toBe('brown');
    expect(colorWord('#2F7F86')).toBe('teal');
    expect(colorWord('#D9A43A')).toBe('gold');
    expect(colorWord('#C9573F')).toMatch(/red|rust/);
  });
});

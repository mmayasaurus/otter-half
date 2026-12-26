import { describe, expect, it } from 'vitest';
import type { PlankTone } from '@/kits/arcade-board-kit';
import { RIMS } from './plank';

/** The kit's plank faces and their shade, and what planks stand on here: the well's sand and the two panel surfaces. */
const PLANKS: Readonly<Record<PlankTone, [base: string, dark: string]>> = {
  pale: ['#E9D2A6', '#B99A63'], honey: ['#D9A441', '#9E6F1C'], russet: ['#B5623A', '#7A3A1E'], drift: ['#A9A39A', '#6F6A62'],
  moss: ['#8A9A4B', '#56652A'], tar: ['#4A3F3A', '#2A2320'], pearl: ['#F4EEE6', '#C9BFD6'],
};
const GROUNDS = { day: ['#F3E6C4', '#FFFAF0', '#F2E3C9'], night: ['#3A3526', '#14313D', '#1C3F4D'] } as const;

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('planks against their ground', () => {
  it.each(['day', 'night'] as const)('shows every tone at 3:1 or better by %s', (theme) => {
    for (const [tone, colors] of Object.entries(PLANKS)) {
      const rim = RIMS[theme][tone as PlankTone];
      for (const ground of GROUNDS[theme]) {
        const best = Math.max(...(rim ? [rim] : colors).map((color) => contrast(color, ground)));
        expect(best, `${tone} on ${ground}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../content/pack';
import { cluesOf, maskOfArt } from './clues';
import { grainAt, sketchLayout } from './layout';
import { generatePattern } from './pattern';

describe('sketchLayout', () => {
  it('fits every picture at 360 px with grains of at least 22 px', () => {
    for (const p of PUZZLES) {
      const clues = cluesOf(maskOfArt(p.art), p.size);
      for (const labels of [false, true]) {
        const l = sketchLayout({ size: p.size, clues, width: 360, height: 460, labels });
        expect(l.cell, p.id).toBeGreaterThanOrEqual(22);
        expect(l.boardW, p.id).toBeLessThanOrEqual(360);
      }
    }
    for (let seed = 1; seed < 200; seed++) {
      const l = sketchLayout({ size: 10, clues: generatePattern(seed).clues, width: 360, height: 420, labels: true });
      expect(l.boardW).toBeLessThanOrEqual(360);
    }
  });

  it('collapses the hidden axis and finds grains under the finger', () => {
    const clues = cluesOf(maskOfArt(PUZZLES[24]!.art), 8);
    const l = sketchLayout({ size: 8, clues, width: 360, height: 600, showAxis: 'cols' });
    expect(l.gutterW).toBe(28);
    expect(grainAt(l, l.gridX + 1, l.gridY + 1)).toEqual({ col: 0, row: 0, inside: true });
    expect(grainAt(l, l.gridX - 1, l.gridY + 1).inside).toBe(false);
  });
});

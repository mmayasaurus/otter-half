import { describe, expect, it } from 'vitest';
import { nearestKey } from './SeaKeys';

describe('the sea keyboard', () => {
  const width = 360;
  it('gives every touch to the nearest key, also between two of them', () => {
    // Walk along the top row: the letters come in order, and each boundary flips from one neighbour to the next.
    const row: string[] = [];
    for (let x = 0; x < width; x += 1) {
      const key = nearestKey(x, 4, width);
      if (key && row.at(-1) !== key) row.push(key);
    }
    expect(row.join('')).toBe('qwertyuiop');
  });
  it('reaches all 26 letters', () => {
    const all = new Set<string>();
    for (let y = 0; y < 260; y += 6) for (let x = 0; x < width; x += 6) {
      const key = nearestKey(x, y, width);
      if (key) all.add(key);
    }
    expect([...all].sort().join('')).toBe('abcdefghijklmnopqrstuvwxyz');
  });
});

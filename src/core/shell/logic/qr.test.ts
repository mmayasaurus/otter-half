import { describe, expect, it } from 'vitest';
import { finderOrigins, inFinder, qrDataPath, qrMatrix } from './qr';

describe('qr', () => {
  const m = qrMatrix('https://otterhalf.example/join/K7MQ2X');
  const n = m.length;

  it('builds a square matrix of a valid QR size', () => {
    expect(n).toBeGreaterThanOrEqual(21);
    expect((n - 17) % 4).toBe(0);
    for (const row of m) expect(row.length).toBe(n);
  });
  it('has the three finder patterns where the standard puts them', () => {
    for (const [x, y] of finderOrigins(n)) {
      // outer ring dark, inner ring light, 3x3 core dark
      expect(m[y][x]).toBe(true);
      expect(m[y + 6][x + 6]).toBe(true);
      expect(m[y + 1][x + 1]).toBe(false);
      expect(m[y + 3][x + 3]).toBe(true);
      expect(inFinder(y + 3, x + 3, n)).toBe(true);
    }
    expect(inFinder(n - 1, n - 1, n)).toBe(false);
    expect(inFinder(10, 10, n)).toBe(false);
  });
  it('draws every dark data module exactly once', () => {
    const path = qrDataPath(m);
    let drawn = 0;
    for (const run of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) {
      const [c, r, w] = [Number(run[1]), Number(run[2]), Number(run[3])];
      expect(Number(run[4])).toBe(w);
      for (let i = 0; i < w; i++) {
        expect(m[r][c + i]).toBe(true);
        expect(inFinder(r, c + i, n)).toBe(false);
      }
      drawn += w;
    }
    let expected = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c] && !inFinder(r, c, n)) expected++;
    expect(drawn).toBe(expected);
  });
  it('is deterministic and differs per text', () => {
    expect(qrDataPath(qrMatrix('abc'))).toBe(qrDataPath(qrMatrix('abc')));
    expect(qrDataPath(qrMatrix('abc'))).not.toBe(qrDataPath(qrMatrix('abd')));
  });
});

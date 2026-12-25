import { describe, expect, it } from 'vitest';
import { FALLBACK_PATTERNS } from '../content/fallbackPatterns';
import { cluesOf, maskOfArt } from './clues';
import { generatePattern, orbit, patternRing, shapeOk, type Symmetry } from './pattern';
import { solveGrid } from './solver';

const symmetric = (mask: Uint8Array, sym: Symmetry): boolean =>
  mask.every((v, i) => orbit(sym, i).every((k) => mask[k] === v));

describe('generatePattern', () => {
  it('makes 2,000 fair, symmetric patterns in a row without a spare', { timeout: 120_000 }, () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 2000; seed++) {
      const p = generatePattern(seed);
      const ok = !p.fallback && symmetric(p.mask, p.sym) && shapeOk(p.mask) && p.rounds >= 3 && p.rounds <= 9;
      const r = solveGrid(10, p.clues);
      if (!ok || r.status !== 'solved' || r.grid.some((v, i) => (v === 1 ? 1 : 0) !== p.mask[i])) {
        throw new Error(`seed ${seed} is not fair`);
      }
      seen.add(p.mask.join(''));
    }
    expect(seen.size).toBeGreaterThan(1950);
  });

  it('gives both phones the same puzzle', () => {
    expect(generatePattern(123456789)).toEqual(generatePattern(123456789));
    const p = generatePattern(3_000_000_000);
    expect(p.clues).toEqual(cluesOf(p.mask, 10));
  });

  it('pins today\'s results: a change here needs a new RULES_VERSION', () => {
    expect([1, 2, 3].map((s) => { const p = generatePattern(s); return `${p.sym}:${p.rounds}:${p.attempts}`; }))
      .toMatchInlineSnapshot(`
        [
          "flip:5:1",
          "flip:4:1",
          "quad:5:1",
        ]
      `);
  });

  it('keeps six good spares', () => {
    expect(FALLBACK_PATTERNS).toHaveLength(6);
    for (const f of FALLBACK_PATTERNS) {
      const mask = maskOfArt(f.art);
      const r = solveGrid(10, cluesOf(mask, 10));
      expect([mask.length, symmetric(mask, f.sym), shapeOk(mask), r.status]).toEqual([100, true, true, 'solved']);
      if (r.status === 'solved') {
        expect(r.rounds).toBeGreaterThanOrEqual(3);
        expect(r.rounds).toBeLessThanOrEqual(9);
      }
    }
  });

  it('colours its rings symmetrically', () => {
    for (let i = 0; i < 100; i++) for (const k of orbit('quad', i)) expect(patternRing(k)).toBe(patternRing(i));
  });
});

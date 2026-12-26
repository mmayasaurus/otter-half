/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATTERNS } from './breath/patterns';
import { BASIS_LABEL, CLOSING_LINES, SAFETY_TEXT, closingLine, phaseWords, stopAfterLabel, timeLeftLabel, type ClosingPool } from './copy';

const pools = Object.keys(CLOSING_LINES) as ClosingPool[];

describe('closing lines', () => {
  it('holds three pools of eight short, different lines without numbers', () => {
    const all = pools.flatMap((p) => CLOSING_LINES[p]);
    expect(pools.map((p) => CLOSING_LINES[p].length)).toEqual([8, 8, 8]);
    expect(new Set(all).size).toBe(24);
    for (const line of all) {
      expect(line.length).toBeLessThanOrEqual(60);
      expect(line).not.toMatch(/\d|!/);
    }
  });

  it('gives the same line for the same seed and reaches every line', () => {
    for (const pool of pools) {
      const seen = new Set<string>();
      for (let i = 0; i < 400; i++) {
        const seed = 1_780_000_000_000 + i * 1000;
        expect(closingLine(pool, seed)).toBe(closingLine(pool, seed));
        seen.add(closingLine(pool, seed));
      }
      expect(seen.size).toBe(8);
    }
  });
});

describe('labels', () => {
  it('describes the time left without a clock', () => {
    expect([59_000, 61_000, 170_000].map(timeLeftLabel)).toEqual(['Less than a minute left', 'About 1 minute left', 'About 3 minutes left']);
    expect([null, 300, 1800, 3600].map(stopAfterLabel)).toEqual(['Off', '5 min', '30 min', '1 hour']);
  });

  it('has words for every phase of every pattern, a basis and a safety text', () => {
    for (const p of PATTERNS) {
      expect(BASIS_LABEL[p.basis]).toBeTruthy();
      for (const phase of p.phases) expect(phaseWords(p, phase.kind).word.length).toBeGreaterThan(2);
    }
    for (const t of Object.values(SAFETY_TEXT)) expect(t.compact.length).toBeLessThan(t.full.length);
  });
});

describe('the water', () => {
  it('turns to its night colours on a night screen inside the day theme too', () => {
    const css = readFileSync(new URL('./calm.css', import.meta.url), 'utf8');
    const night = css.slice(css.indexOf(":root[data-theme='dark'] .pck,"));
    expect(night).toMatch(/^:root\[data-theme='dark'\] \.pck,\s*\.oh-night \.pck \{\s*--pck-sky-top:/);
  });
});

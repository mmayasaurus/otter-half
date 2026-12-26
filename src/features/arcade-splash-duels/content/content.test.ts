import { describe, expect, it } from 'vitest';
import { CARDS } from './cards';
import { BOT_SERIES_LINES, PEBBLE_LINES, RIBBONS, SERIES_LINES, SLIP_LINES, UNFINISHED_LINES, COPY, fill, pebbleLine, ribbonLine, seriesLine } from './copy';
import { HOW_TO_BASICS, HOW_TO_SPLASHES } from './howto';
import { WORDS } from './words';

const flat = (value: unknown): string[] => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(flat) : []);

describe('words', () => {
  const all = Object.values(WORDS).flat();
  it('has 60 / 90 / 90 / 60 unique lowercase words of the right length', () => {
    expect([3, 4, 5, 6].map((n) => WORDS[n as 3].length)).toEqual([60, 90, 90, 60]);
    for (const [n, words] of Object.entries(WORDS)) for (const w of words) expect(w).toMatch(new RegExp(`^[a-z]{${n}}$`));
    expect(new Set(all).size).toBe(300);
    for (const w of all) expect(w).not.toMatch(/(.)\1\1/);
  });
  it('holds no plural or tense of another word', () => {
    const set = new Set(all);
    for (const w of all) {
      for (const end of ['s', 'es', 'd', 'ed', 'ing', 'er', 'y']) expect(set.has(w + end), `${w}${end}`).toBe(false);
      expect(set.has(`${w}${w.at(-1)}y`) || set.has(`${w}${w.at(-1)}ed`), w).toBe(false);
    }
  });
});

describe('copy', () => {
  it('keeps to the promised numbers and lengths', () => {
    const ribbons = flat(RIBBONS);
    expect(ribbons).toHaveLength(8);
    for (const r of ribbons) expect(r.length).toBeLessThanOrEqual(40);
    expect(flat(SERIES_LINES)).toHaveLength(8);
    expect(UNFINISHED_LINES).toHaveLength(4);
    expect([PEBBLE_LINES.ahead.length, PEBBLE_LINES.behind.length]).toEqual([6, 6]);
    for (const l of flat(PEBBLE_LINES)) expect(l.length).toBeLessThanOrEqual(36);
    expect(flat(SLIP_LINES)).toHaveLength(8);
    for (const l of flat(SLIP_LINES)) expect(l.length).toBeLessThanOrEqual(24);
    expect(HOW_TO_BASICS).toHaveLength(5);
    expect(HOW_TO_SPLASHES).toHaveLength(6);
    for (const card of Object.values(CARDS)) {
      expect(card.blurb.length).toBeLessThanOrEqual(50);
      const words = card.verb.split(' ').length;
      expect(words >= 2 && words <= 5, card.verb).toBe(true);
    }
  });
  it('never uses the words we do not say', () => {
    const everything = [CARDS, RIBBONS, SERIES_LINES, BOT_SERIES_LINES, UNFINISHED_LINES, PEBBLE_LINES, SLIP_LINES, COPY, HOW_TO_BASICS].flatMap(flat);
    for (const line of everything) expect(line).not.toMatch(/\b(lives|game over|lose|loser|lost|fail(ed)?|streak|easy mode|beaten)\b/i);
  });
  it('credits the right side', () => {
    const names = { a: 'Ari', b: 'Bo' };
    for (let seed = 0; seed < 40; seed++) {
      expect(ribbonLine(800, 700, names, seed)).toContain('Ari');
      expect(ribbonLine(700, 710, names, seed)).toContain('Bo');
      expect(ribbonLine(700, 700, names, seed)).not.toMatch(/Ari|Bo\b|\{/);
      expect(seriesLine(1, 3, names, seed)).toMatch(/Bo/);
      for (const line of [seriesLine(1, 3, names, seed), seriesLine(2, 2, names, seed), seriesLine(3, 2, names, seed)]) expect(line).not.toContain('{');
      expect(PEBBLE_LINES.ahead).toContain(pebbleLine(1, 2, seed));
      expect(PEBBLE_LINES.behind).toContain(pebbleLine(2, 1, seed));
    }
    expect(fill('{a} {b}', { a: 1 })).toBe('1 {b}');
  });
});

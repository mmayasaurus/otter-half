import { describe, expect, it } from 'vitest';
import { LINES, type LineSet } from '../content/lines';
import { dipLine, lineSetFor, type LineFacts } from './lines';

const facts = (over: Partial<LineFacts> = {}): LineFacts => ({
  mixed: false, late: false, iWasLater: false, level: false, halves: { mine: 80, theirs: 60 }, band: 'high-tide', ...over,
});
const names = { me: 'Mara', partner: 'Jo', game: 'Tidestack' };

describe('lineSetFor', () => {
  it('follows the priority order', () => {
    const everything = facts({ mixed: true, late: true, band: undefined, level: true, halves: { mine: 50, theirs: 50 } });
    expect(lineSetFor(everything)).toBe('mixed');
    expect(lineSetFor({ ...everything, mixed: false })).toBe('unrated');
    expect(lineSetFor({ ...everything, mixed: false, band: 'swell' })).toBe('late');
    expect(lineSetFor({ ...everything, mixed: false, band: 'swell', iWasLater: true })).toBe('late-me');
    expect(lineSetFor({ ...everything, mixed: false, band: 'swell', late: false })).toBe('dead-heat');
    expect(lineSetFor(facts({ halves: { mine: 80, theirs: 77 } }))).toBe('close');
    expect(lineSetFor(facts({ halves: { mine: 80, theirs: 76 } }))).toBe('high-tide');
    expect(lineSetFor(facts({ halves: undefined }))).toBe('high-tide');
    expect(lineSetFor(facts({ band: undefined }))).toBe('unrated');
  });
});

describe('dipLine', () => {
  it('is the same for the same day', () => {
    const one = dipLine('swell', '2026-12-25', names);
    expect(dipLine('swell', '2026-12-25', names)).toBe(one);
    const month = Array.from({ length: 28 }, (_, i) => dipLine('swell', `2026-02-${String(i + 1).padStart(2, '0')}`, names));
    expect(new Set(month).size).toBeGreaterThan(4);
  });
  it('gives both phones the same thought on a late day', () => {
    for (let d = 1; d <= 20; d++) {
      const day = `2026-12-${String(d).padStart(2, '0')}`;
      const theirs = LINES.late.map((line) => line.replace('{partner}', 'Jo')).indexOf(dipLine('late', day, names));
      expect(LINES['late-me'].indexOf(dipLine('late-me', day, names))).toBe(theirs);
      expect(theirs).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('the deck', () => {
  const all = Object.entries(LINES).flatMap(([set, lines]) => lines.map((line) => ({ set: set as LineSet, line })));
  it('has the full quantities, 78 lines and no repeats', () => {
    const size = (set: LineSet): number => LINES[set].length;
    expect((['ripple', 'swell', 'high-tide', 'spring-tide'] as const).map(size)).toEqual([10, 10, 10, 10]);
    expect((['close', 'dead-heat', 'late', 'late-me', 'solo'] as const).map(size)).toEqual([6, 6, 6, 6, 6]);
    expect((['mixed', 'unrated'] as const).map(size)).toEqual([4, 4]);
    expect(all).toHaveLength(78);
    expect(new Set(all.map((l) => l.line)).size).toBe(78);
  });
  it('is short, kind and free of leftover placeholders', () => {
    for (const { set, line } of all) {
      const filled = dipLineRaw(line);
      expect(filled.length, filled).toBeLessThanOrEqual(110);
      expect(filled, filled).not.toMatch(/[{}]/);
      expect(filled, `${set}: ${filled}`).not.toMatch(/\b(lose|loses|loser|lost)\b|beat|fail|streak|waiting|missed|caught up/i);
    }
  });
  it('names both people or neither wherever both phones read the same set', () => {
    for (const { set, line } of all) {
      if (set === 'late') continue;
      expect(line.includes('{me}'), line).toBe(line.includes('{partner}'));
    }
  });
});

function dipLineRaw(line: string): string {
  return line.replace('{me}', 'Alexandria').replace('{partner}', 'Bartholomew').replace('{game}', 'Sea Glass Voyage');
}

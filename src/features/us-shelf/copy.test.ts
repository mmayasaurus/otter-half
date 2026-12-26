import { describe, expect, it } from 'vitest';
import { lintCopy } from '@/core/copy';
import { DRIFTED, INVENTED, LINES, MOOD_IDS, NO_OVERLAP, OTTERS, PICKED, PUT_UP, VERDICT_PLACEHOLDERS, countOf, steady } from './copy';

const banks = { VERDICT_PLACEHOLDERS, NO_OVERLAP, PUT_UP, DRIFTED, INVENTED, ...LINES, ...PICKED };

describe('the words', () => {
  it('come in the quantities the design asks for', () => {
    const size = Object.fromEntries(Object.entries(banks).map(([k, v]) => [k, v.length]));
    expect(size).toEqual({
      VERDICT_PLACEHOLDERS: 12, NO_OVERLAP: 5, PUT_UP: 6, DRIFTED: 4, INVENTED: 20, twin: 10, near: 10, split: 14, shores: 8,
      match: 3, tide: 3, keen: 3, solo: 3, 'only-one': 3,
    });
    expect(MOOD_IDS).toHaveLength(6);
    expect(Object.keys(OTTERS)).toHaveLength(5);
  });
  it('never repeat themselves and fit under a headline', () => {
    const all = Object.values(banks).flat();
    expect(new Set(all.map((l) => l.toLowerCase())).size).toBe(all.length);
    for (const line of all) expect(line.length, line).toBeLessThanOrEqual(70);
  });
  it('pass the house rules', () => {
    const strings = Object.fromEntries(Object.entries(banks).flatMap(([bank, lines]) => lines.map((l, i) => [`${bank}.${i}`, l])));
    expect(lintCopy(strings)).toEqual([]);
  });
  it('count and choose steadily', () => {
    expect([countOf('film', 1), countOf('film', 12), countOf('series', 1), countOf('other', 2)]).toEqual(['1 film', '12 films', '1 series', '2 other things']);
    expect(steady(PUT_UP, 'abc')).toBe(steady(PUT_UP, 'abc'));
  });
});

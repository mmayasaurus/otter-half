import { describe, expect, it } from 'vitest';
import { quiz as trips } from '../content/trips';
import type { Band, FloatAnswer, Question } from '../types';
import { pick, rank, slide, toss, typed } from './fixtures';
import { UNPLACED, bandOf, contribution, lineText, openerOf, patternOf, placedLines, spotOf } from './score';

const q = (n: string): Question => trips.questions.find((x) => x.id === `trips.${n}`)!;
const spot = (line: string, sheet: Record<string, FloatAnswer | null>) => spotOf(trips.questions, line, (id) => sheet[id.slice(6)]);

describe('contributions', () => {
  it('reads each form', () => {
    expect(contribution(q('q01'), pick('d'), 'plan')).toBe(90);
    expect(contribution(q('q01'), pick('a'), 'plan')).toBeNull();
    expect(contribution(q('q02'), slide(80), 'plan')).toBe(80);
    expect(contribution(q('q02'), slide(80), 'tempo')).toBeNull();
    expect(contribution(q('q07'), toss('b'), 'plan')).toBe(15);
    expect(contribution(q('q07'), toss('b'), 'nest')).toBeNull();
  });
  it('turns a flipped slide round', () => {
    expect(contribution({ ...q('q02'), flip: true } as Question, slide(80), 'plan')).toBe(20);
  });
  it('weights a ranking 3, 2, 1 over the items that speak to the line', () => {
    expect(contribution(q('q11'), rank('b', 'c', 'f'), 'tempo')).toBeCloseTo((80 * 3 + 10 * 2 + 20) / 6);
    expect(contribution(q('q11'), rank('d', 'c', 'f'), 'tempo')).toBeCloseTo((10 * 2 + 20) / 3);
    expect(contribution(q('q11'), rank('d', 'e', 'a'), 'tempo')).toBeNull();
  });
  it('hears nothing in typed, skipped, unknown and misplaced answers', () => {
    for (const a of [typed('a kite'), null, undefined, pick('z'), slide(10)]) expect(contribution(q('q01'), a, 'tempo')).toBeNull();
  });
});

describe('spots', () => {
  it('gives the worked example: 77 and 17, opposite, B low and A high', () => {
    const a = spot('plan', { q02: slide(80), q07: toss('a'), q10: pick('b') });
    const b = spot('plan', { q02: slide(30), q07: toss('b'), q10: pick('a') });
    expect([a, b]).toEqual([77, 17]);
    const [plan] = placedLines(trips, { plan: { A: a!, B: b! } }, 'A', 'B');
    expect(plan!.band).toBe('opposite');
    const text = lineText(plan!, { id: 'A', name: 'Ada' }, { id: 'B', name: 'Bo' });
    expect(text).toBe("Ada brings the map and Bo brings the detours. Together that's a trip with a spine and a few surprises.");
    expect(lineText(plan!, { id: 'B', name: 'Bo' }, { id: 'A', name: 'Ada' })).toBe(text);
  });
  it('rounds half up', () => {
    expect(spot('plan', { q02: slide(80), q07: toss('a') })).toBe(83); // 82.5
  });
  it('needs two contributions', () => {
    expect(spot('plan', { q02: slide(80) })).toBeNull();
    expect(spot('plan', { q02: slide(80), q07: null, q10: typed('no') })).toBeNull();
    expect(spot('nest', {})).toBeNull();
  });
});

describe('bands', () => {
  it.each<[number, number, Band]>([
    [30, 50, 'nearMid'], [30, 51, 'apart'], [30, 79, 'apart'], [30, 80, 'opposite'], [100, 0, 'opposite'],
    [39, 40, 'nearLow'], [40, 40, 'nearMid'], [60, 60, 'nearMid'], [60, 61, 'nearHigh'], [35, 44, 'nearLow'], [61, 60, 'nearHigh'],
  ])('%i and %i: %s', (a, b, band) => { expect(bandOf(a, b)).toBe(band); });
});

describe('the opener', () => {
  const all: (Band | null)[] = ['nearLow', 'nearMid', 'nearHigh', 'apart', 'opposite', null];
  const combos = (n: number): (Band | null)[][] => (n === 0 ? [[]] : combos(n - 1).flatMap((c) => all.map((b) => [...c, b])));
  it('finds exactly one pattern for every combination of two and three lines', () => {
    const seen = new Set<string>();
    for (const combo of [...combos(2), ...combos(3)]) {
      const bands = combo.filter((b): b is Band => b !== null);
      const near = bands.filter((b) => b.startsWith('near')).length;
      const far = bands.filter((b) => b === 'opposite').length;
      const expected = !bands.length ? 'light' : far >= 2 ? 'poles' : near === bands.length ? 'calm' : near === 0 ? 'stretch' : 'blend';
      expect(patternOf(bands)).toBe(expected);
      seen.add(expected);
    }
    expect(seen.size).toBe(5);
  });
  it('uses the shared words when nothing is placed, and says so on the line', () => {
    const lines = placedLines(trips, { plan: { A: 10 } }, 'A', 'B');
    expect(lines.every((l) => l.band === null && l.spots === null)).toBe(true);
    expect(openerOf(trips, lines).title).toBe('A light dip');
    expect(lineText(lines[0]!, { id: 'A', name: 'Ada' }, { id: 'B', name: 'Bo' })).toBe(UNPLACED);
  });
  it("uses the quiz's own words otherwise", () => {
    const at = (a: number, b: number) => ({ A: a, B: b });
    expect(openerOf(trips, placedLines(trips, { plan: at(10, 90), tempo: at(10, 90), nest: at(50, 50) }, 'A', 'B')).title).toBe('A map and a kite');
    expect(openerOf(trips, placedLines(trips, { plan: at(10, 20) }, 'A', 'B')).title).toBe('Same tide, same bag');
  });
});

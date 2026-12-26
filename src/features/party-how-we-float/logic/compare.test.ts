import { describe, expect, it } from 'vitest';
import { quiz as trips } from '../content/trips';
import type { FloatAnswer, Reading } from '../types';
import { chatsOf, chooseTry, driftText, isShared, monthOf, pairings, sharesOf, strength } from './compare';
import { pick, rank, slide, toss, typed } from './fixtures';
import { placedLines } from './score';
import { cutAtWord, lineAria, storyLine, towards } from './words';

const q = (n: string) => trips.questions.find((x) => x.id === `trips.${n}`)!;
type Two = [FloatAnswer | [FloatAnswer, string], FloatAnswer | [FloatAnswer, string]];
const answers = (sheet: Record<string, Two>): Reading['answers'] => Object.fromEntries(Object.entries(sheet).map(([id, [a, b]]) => {
  const said = (x: Two[0]) => (Array.isArray(x) ? { a: x[0], note: x[1] } : { a: x });
  return [`trips.${id}`, { A: said(a), B: said(b) }];
}));
const pairs = (sheet: Record<string, Two>) => pairings(trips, answers(sheet), 'A', 'B');

describe('shared or not', () => {
  it.each<[string, FloatAnswer, FloatAnswer, boolean]>([
    ['the same option', pick('a'), pick('a'), true], ['two options', pick('a'), pick('b'), false],
    ['the same words, tidied', typed('  A big  KITE '), typed('a big kite'), true], ['other words', typed('kite'), typed('boat'), false],
    ['typed against picked', typed('kite'), pick('a'), false],
    ['slides 15 apart', slide(40), slide(55), true], ['slides 20 apart', slide(40), slide(60), false],
    ['the same first item', rank('a', 'b', 'c'), rank('a', 'd', 'e'), true],
    ['the same three, reordered', rank('a', 'b', 'c'), rank('c', 'a', 'b'), true],
    ['two in common, other first', rank('a', 'b', 'c'), rank('b', 'a', 'd'), false],
    ['the same side', toss('a'), toss('a'), true], ['two sides', toss('a'), toss('b'), false],
  ])('%s', (_, a, b, same) => { expect(isShared(a, b)).toBe(same); expect(isShared(b, a)).toBe(same); });
});

describe('how different', () => {
  it('measures each form', () => {
    expect(strength(q('q01'), pick('a'), pick('b'))).toBeCloseTo(0.8);
    expect(strength(q('q01'), pick('c'), pick('d'))).toBeCloseTo((70 + 20) / 200);
    expect(strength(q('q08'), pick('a'), pick('c'))).toBe(0.5); // no line in common
    expect(strength(q('q01'), typed('x'), pick('b'))).toBe(0.5);
    expect(strength(q('q02'), slide(20), slide(80))).toBeCloseTo(0.6);
    expect(strength(q('q04'), rank('a', 'b', 'c'), rank('d', 'b', 'e'))).toBeCloseTo(2 / 3);
    expect(strength(q('q03'), toss('a'), toss('b'))).toBe(0.7);
  });
});

describe('things you share', () => {
  it('sorts by form, then order, and stops at four', () => {
    const list = sharesOf(pairs({
      q01: [pick('b'), pick('b')], q02: [slide(80), slide(75)], q03: [toss('a'), toss('a')], q05: [pick('a'), pick('a')],
      q04: [rank('a', 'b', 'c'), rank('a', 'd', 'e')], q07: [toss('b'), toss('b')],
    }));
    expect(list.map((s) => s.id)).toEqual(['trips.q04', 'trips.q01', 'trips.q05', 'trips.q03']);
    expect(list[1]!.text).toBe('The first hour away: Nap, then see');
    expect(list[0]!.text).toBe('Space in the bag: your own pillow, first for both');
  });
  it('words slides and reordered rankings without a number', () => {
    const text = (sheet: Record<string, Two>) => sharesOf(pairs(sheet))[0]!.text;
    expect(text({ q02: [slide(70), slide(80)] })).toBe('Booking ahead: you both lean towards nearly every day');
    expect(text({ q02: [slide(20), slide(30)] })).toBe('Booking ahead: you both lean towards just the way there');
    expect(text({ q02: [slide(55), slide(65)] })).toBe('Booking ahead: both near the middle');
    expect(text({ q04: [rank('a', 'b', 'c'), rank('b', 'c', 'a')] })).toBe('Space in the bag: the same three, in your own order');
  });
});

describe('worth a chat', () => {
  it('keeps the widest three, earlier questions first on a tie', () => {
    expect(chatsOf(pairs({
      q12: [toss('a'), toss('b')], q03: [toss('a'), toss('b')], q07: [toss('a'), toss('b')], q02: [slide(0), slide(100)],
    })).map((c) => c.q.id)).toEqual(['trips.q02', 'trips.q03', 'trips.q07']);
  });
  it('has a floor at 0.3', () => {
    expect(chatsOf(pairs({ q02: [slide(40), slide(65)] }))).toEqual([]);
    expect(chatsOf(pairs({ q02: [slide(40), slide(70)] }))).toHaveLength(1);
    // The floor is about the difference alone: a note does not lift a small one over it.
    expect(chatsOf(pairs({ q02: [[slide(40), 'hm'], slide(65)] }))).toEqual([]);
  });
  it('lifts typed answers and notes', () => {
    const order = (sheet: Record<string, Two>) => chatsOf(pairs(sheet)).map((c) => c.q.id.slice(6));
    expect(order({ q02: [slide(0), slide(55)], q06: [slide(0), slide(60)] })).toEqual(['q06', 'q02']);
    expect(order({ q02: [[slide(0), 'why'], slide(55)], q06: [slide(0), slide(60)] })).toEqual(['q02', 'q06']);
    expect(order({ q01: [typed('swim'), pick('a')], q02: [slide(0), slide(60)] })).toEqual(['q01', 'q02']);
    expect(order({ q01: [typed('swim'), pick('a')], q02: [slide(0), slide(65)] })).toEqual(['q01', 'q02']); // 0.65 each
  });
  it('leaves out one-sided answers and ones this app does not know', () => {
    const one: Reading['answers'] = { 'trips.q01': { A: { a: pick('a') } }, 'trips.q99': { A: { a: toss('a') }, B: { a: toss('b') } }, 'trips.q05': { A: { a: pick('z') }, B: { a: pick('a') } } };
    expect(pairings(trips, one, 'A', 'B')).toEqual([]);
  });
});

describe('try this week', () => {
  it('follows the widest line, the first one on a tie', () => {
    expect(chooseTry(trips, { plan: { A: 10, B: 40 }, tempo: { A: 0, B: 90 } }, 's')).toBe('trips.t2');
    expect(chooseTry(trips, { nest: { A: 0, B: 60 }, plan: { A: 60, B: 0 } }, 's')).toBe('trips.t1');
  });
  it('falls back to an idea for anyone, always the same for a seed', () => {
    const near = { plan: { A: 50, B: 55 } };
    expect(['trips.t4', 'trips.t5', 'trips.t6']).toContain(chooseTry(trips, near, 'seed'));
    expect(chooseTry(trips, near, 'seed')).toBe(chooseTry(trips, near, 'seed'));
    expect(new Set(Array.from({ length: 40 }, (_, i) => chooseTry(trips, {}, `s${i}`))).size).toBe(3);
  });
});

describe('then and now', () => {
  const A = { id: 'A', name: 'Ada' };
  const B = { id: 'B', name: 'Bo' };
  const text = (a: number, b: number, before: Record<string, number> | null) =>
    driftText(placedLines(trips, { plan: { A: a, B: b } }, 'A', 'B')[0]!, before, A, B, 'March');
  it('speaks at a move of 15, not 14', () => {
    expect(text(64, 50, { A: 50, B: 50 })).toBe('Much the same spot as in March.');
    expect(text(65, 50, { A: 50, B: 50 })).toBe('Ada has drifted a little since March.');
    expect(text(50, 35, { A: 50, B: 50 })).toBe('Bo has drifted a little since March.');
    expect(text(65, 35, { A: 50, B: 50 })).toBe("You've both drifted since March.");
  });
  it('is quiet about lines either card did not place', () => {
    expect(text(50, 50, null)).toBeNull();
    expect(driftText(placedLines(trips, {}, 'A', 'B')[0]!, { A: 1, B: 2 }, A, B, 'March')).toBeNull();
  });
  it('adds the year only when it differs', () => {
    const at = (y: number, m: number) => new Date(y, m, 15).getTime();
    expect(monthOf(at(2026, 2), at(2026, 9))).not.toMatch(/2026/);
    expect(monthOf(at(2025, 2), at(2026, 9))).toMatch(/2025/);
  });
});

describe('in words', () => {
  it('describes a slide in five steps', () => {
    expect([0, 20, 50, 80, 100].map((v) => towards(v, 'Loose plan', 'Full plan'))).toEqual([
      'All the way towards loose plan', 'Leaning towards loose plan', 'In the middle', 'Leaning towards full plan', 'All the way towards full plan']);
    expect(towards(100, 'Loose plan', 'I started it')).toBe('All the way towards I started it');
  });
  it('describes a line for a screen reader', () => {
    expect(lineAria(trips.lines[0]!, [{ name: 'Sam', spot: 10 }, { name: 'Alex', spot: 90 }])).toBe('Loose plan to full plan. Sam sits towards loose plan, Alex towards full plan.');
  });
  it('cuts a story line at a word', () => {
    expect(storyLine('Detours', 'Which detour was worth it?')).toBe('Detours: Which detour was worth it?');
    const cut = cutAtWord('word '.repeat(40).trim(), 120);
    expect(Array.from(cut).length).toBeLessThanOrEqual(120);
    expect(cut).toMatch(/word…$/);
  });
});

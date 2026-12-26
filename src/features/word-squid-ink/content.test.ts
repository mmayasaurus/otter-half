import { describe, expect, it } from 'vitest';
import { cipherGate } from '@/kits/word-puzzle-kit';
import { normalizePhrase } from '@/kits/word-kit';
import { LINES } from './data/lines';
import { tideForecast } from './forecast';
import { KEEP_HIDDEN, letterCount } from './rules';
import { LINE_COUNT, PACKS, doneCount, linesDone, myOrder, nextLine, soloCipher } from './solo';

describe('solo lines', () => {
  it('ship in full, with unique ids and texts', () => {
    expect(LINES.length).toBeGreaterThanOrEqual(150);
    expect(LINES).toHaveLength(LINE_COUNT);
    for (const { id, count } of PACKS) expect(LINES.filter((l) => l.pack === id)).toHaveLength(count);
    expect(new Set(LINES.map((l) => l.id)).size).toBe(LINES.length);
    expect(new Set(LINES.map((l) => l.text.toLowerCase())).size).toBe(LINES.length);
  });
  it.each(LINES.map((l) => [l.id, l] as const))('%s is fair under both seals', (_, { text, hint }) => {
    const letters = normalizePhrase(text).letters;
    expect(letterCount(text)).toBeGreaterThanOrEqual(25);
    expect(letterCount(text)).toBeLessThanOrEqual(80);
    expect(cipherGate(text).sendable).toBe(true);
    expect(tideForecast(letters, [])).toBeLessThanOrEqual(4);
    expect(new Set(letters).size).toBeGreaterThanOrEqual(KEEP_HIDDEN + 3);
    expect(text).toMatch(/^[A-Za-z ,.:'-]+$/);
    expect(hint.length).toBeLessThanOrEqual(40);
    expect(hint.length).toBeGreaterThan(0);
  });
  it('gives the same cipher for the same line', () => {
    expect(soloCipher(LINES[0])).toEqual(soloCipher(LINES[0]));
  });
});

describe('what comes next', () => {
  const order = ['a', 'b', 'c'];
  it('is mine and stable', () => {
    const ids = LINES.map((l) => l.id);
    expect(myOrder(ids, 'rob')).toEqual(myOrder(ids, 'rob'));
    expect(myOrder(ids, 'rob')).not.toEqual(myOrder(ids, 'sam'));
    expect(myOrder(ids, 'rob').sort()).toEqual([...ids].sort());
  });
  it('takes new lines, then lost ones, then the one solved longest ago', () => {
    expect(nextLine(order, 'tide', undefined)).toBe('a');
    expect(nextLine(order, 'tide', { v: 1, done: { 't.a': { d: '2026-01-01', n: 1 } }, lost: { 't.b': 5 } })).toBe('c');
    expect(nextLine(order, 'cipher', { v: 1, done: { 't.a': { d: '2026-01-01', n: 1 } } })).toBe('a');
    expect(nextLine(order, 'tide', { v: 1, done: { 't.a': { d: '2026-01-01', n: 1 } }, lost: { 't.b': 9, 't.c': 5 } })).toBe('c');
    const done = { 't.a': { d: '2026-01-03', n: 1, at: 30 }, 't.b': { d: '2026-01-01', n: 1, at: 10 }, 't.c': { d: '2026-01-02', n: 1, at: 20 } };
    expect(nextLine(order, 'tide', { v: 1, done })).toBe('b');
    expect(nextLine(order, 'tide', { v: 1, done }, 'b')).toBe('c');
  });
  it('counts per seal and per line', () => {
    const doc = { v: 1 as const, done: { 't.a': { d: '', n: 0 }, 'c.a': { d: '', n: 0 }, 'c.b': { d: '', n: 0 } } };
    expect([doneCount(doc, 'tide'), doneCount(doc, 'cipher'), linesDone(doc)]).toEqual([1, 2, 2]);
  });
});

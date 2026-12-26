import { describe, expect, it } from 'vitest';
import * as copy from '../content/copy';
import { HUNT_HOW_TO, POOL_HOW_TO, describeComfort } from '../content/howto';
import { fillLine, pickLine, poolName } from './names';

const every = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(every) : []);
const longest = (lines: readonly string[]) => Math.max(...lines.map((l) => l.length));

describe('content', () => {
  it('has the full sets', () => {
    expect(copy.POOL_ADJECTIVES).toHaveLength(24);
    expect(copy.POOL_NOUNS).toHaveLength(24);
    expect(new Set([...copy.POOL_ADJECTIVES, ...copy.POOL_NOUNS]).size).toBe(48);
    expect(copy.OUCH_LINES).toHaveLength(14);
    expect(copy.CLEAR_LINES).toHaveLength(10);
    expect(copy.WASH_LINES).toHaveLength(8);
    expect(copy.HUNT_FOUND_LINES).toHaveLength(10);
    expect(copy.HUNT_SAFE_LINES).toHaveLength(8);
    expect([...copy.HUNT_RESULT_LINES, ...copy.HUNT_CLOSE_LINES]).toHaveLength(6);
    expect(POOL_HOW_TO).toHaveLength(5);
    expect(HUNT_HOW_TO).toHaveLength(5);
  });
  it('fits its places', () => {
    expect(longest(copy.OUCH_LINES)).toBeLessThanOrEqual(40);
    expect(longest(copy.HUNT_FOUND_LINES)).toBeLessThanOrEqual(30);
    expect(longest(copy.HUNT_SAFE_LINES.map((l) => fillLine(l, { n: 3, partner: 'Alexandra' })))).toBeLessThanOrEqual(40);
    for (const l of copy.HUNT_SAFE_LINES) expect(l).toContain('{n}');
  });
  it('keeps to our vocabulary', () => {
    const all = [...every({ ...copy }), ...[...POOL_HOW_TO, ...HUNT_HOW_TO].flatMap((s) => [s.title, s.body]), ...(['calm', 'rolling', 'choppy'] as const).flatMap(describeComfort)];
    expect(all.length).toBeGreaterThan(120);
    for (const line of all) expect(line).not.toMatch(/\b(mines?|minefield|bombs?|flag(s|ged)?|explo\w+|lives|game over|los(e|es|t|er|ing))\b/i);
  });
});

describe('names and lines', () => {
  it('names a pool from its seed', () => {
    expect(poolName(0)).toBe('Mossy Hollow');
    expect(poolName(1 + (1 << 8))).toBe(`${copy.POOL_ADJECTIVES[257 % 24]} Basin`);
    expect(poolName(0xffffffff)).toBe(poolName(-1));
  });
  it('picks the same line for the same moment', () => {
    const line = pickLine(copy.OUCH_LINES, 42, 'ouch1');
    expect(copy.OUCH_LINES).toContain(line);
    expect(pickLine(copy.OUCH_LINES, 42, 'ouch1')).toBe(line);
    expect(new Set(Array.from({ length: 60 }, (_, i) => pickLine(copy.OUCH_LINES, i, 'x'))).size).toBeGreaterThan(8);
  });
  it('fills slots, with the right article before eight', () => {
    expect(fillLine('A {n}. Over to {partner}.', { n: 3, partner: 'Sam' })).toBe('A 3. Over to Sam.');
    expect(fillLine('A {n}, and a {n}.', { n: 8 })).toBe('An 8, and an 8.');
  });
});

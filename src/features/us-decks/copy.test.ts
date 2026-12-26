import { describe, expect, it } from 'vitest';
import { BANKS, COPY, HOUSE_RULES, MIXES, closingLine, fill, flameLine, listenHint, talkLine } from './copy';

const everything = [...Object.values(BANKS).flat(), ...Object.values(COPY), HOUSE_RULES.title, ...HOUSE_RULES.lines, HOUSE_RULES.button,
  ...Object.values(MIXES).flatMap((m) => [m.title, m.blurb])];

describe('copy', () => {
  it('ships the quantities the spec asks for', () => {
    expect(Object.values(BANKS).map((b) => b.length)).toEqual([8, 6, 4, 10, 6, 12, 6]);
    expect(HOUSE_RULES.lines).toHaveLength(4);
  });
  it('never repeats itself', () => {
    const lines = Object.values(BANKS).flat().map((l) => l.toLowerCase());
    expect(new Set(lines).size).toBe(lines.length);
  });
  it('only uses tokens it can fill', () => {
    for (const line of everything) {
      expect(fill(line, { name: 'Kai', count: 5, deck: 'Mischief', topic: 'Money' }), line).not.toMatch(/[{}]/);
    }
    for (const line of [...BANKS.FIRST_LINES, ...BANKS.SECOND_LINES]) expect(line).toContain('{name}');
    for (const line of [...BANKS.OPEN_LINES, ...BANKS.LISTEN_HINTS, ...BANKS.TALK_LINES, ...BANKS.QUIET_CLOSERS]) expect(line).not.toMatch(/[{}]/);
  });
  it('never keeps a tally and leaves "shell" to the currency', () => {
    for (const line of everything) for (const re of [/shell/i, /skipped/i, /waiting on/i, /you haven['’]t/i, /streak/i]) expect(line, line).not.toMatch(re);
  });
  it('says the same line on both phones', () => {
    expect(flameLine('s1', 2, 0, 'Kai')).toBe(flameLine('s1', 2, 0, 'Kai'));
    expect(flameLine('s1', 0, 1, 'Kai')).toContain('Kai');
    expect(BANKS.LISTEN_HINTS).toContain(listenHint('s1', 3));
    const turns = Array.from({ length: 6 }, (_, t) => talkLine('s1', 0, t));
    expect(new Set(turns).size).toBe(6);
  });
  it('closes calmly after a deep evening and never counts a single card', () => {
    for (let k = 0; k < 60; k++) {
      expect(BANKS.QUIET_CLOSERS).toContain(closingLine(`q${k}`, true, 7));
      expect(closingLine(`o${k}`, false, 1)).not.toMatch(/\d/);
      expect(closingLine(`o${k}`, false, 7)).not.toMatch(/[{}]/);
    }
  });
});

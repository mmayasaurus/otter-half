import { describe, expect, it } from 'vitest';
import { duoLine, fill, LINES, N, S, STRINGS } from './strings';
import type { DuoLineKind } from './types';

const BANNED = ['streak', 'missed', 'late', 'finally', 'still waiting', 'he', 'she', 'his', 'her', 'wife', 'husband', 'boyfriend', 'girlfriend'];
const EXPECTED: Partial<Record<DuoLineKind, number>> = {
  waiting: 8, 'waiting.sub': 3, 'partner-in': 5, unpaired: 2, 'reveal.lead': 4, opening: 2, draw: 6, 'win-by': 6, 'both-solved': 4,
  'closed.mine': 3, 'closed.theirs': 3, 'closed.none': 2, 'tease.prompt': 10, 'tease.label': 2, 'puzzle.loading': 4, 'ghost.done': 2,
};

function everyString(): string[] {
  const notices = Object.values(N).flatMap((n) => [n.title, n.body]);
  return [...Object.values(LINES).flat(), ...notices, ...Object.values(S)];
}

describe('the copy', () => {
  it('has the full set in every group', () => {
    for (const [kind, count] of Object.entries(EXPECTED)) expect(LINES[kind as DuoLineKind], kind).toHaveLength(count);
    expect(new Set(everyString()).size).toBe(everyString().length);
  });
  it('hands every string to the copy lint', () => {
    expect(new Set(Object.values(STRINGS))).toEqual(new Set(everyString()));
  });
  it('stays short, and free of blame, gender and run-of-days talk', () => {
    for (const text of everyString()) {
      expect(text.length, text).toBeLessThanOrEqual(80);
      for (const word of BANNED) expect(new RegExp(`\\b${word}\\b`, 'i').test(text), `"${word}" in "${text}"`).toBe(false);
    }
  });
});

describe('duoLine', () => {
  it('gives both phones the same line for the same round', () => {
    for (let i = 0; i < 50; i++) expect(duoLine('waiting', `r${i}`, { p: 'Sam' })).toBe(duoLine('waiting', `r${i}`, { p: 'Sam' }));
  });
  it('uses every variant over many rounds', () => {
    const seen = new Set(Array.from({ length: 300 }, (_, i) => duoLine('draw', `2026-${i}`)));
    expect(seen.size).toBe(6);
  });
  it('keeps the whisker line for a difference of one', () => {
    for (let i = 0; i < 60; i++) {
      expect(duoLine('win-by', `r${i}`, { w: 'Robin', d: 1 })).toBe('Robin by a whisker.');
      expect(duoLine('win-by', `r${i}`, { w: 'Robin', d: 4 })).toMatch(/Robin.*4|4.*Robin/);
    }
  });
  it('never leaves a placeholder on screen', () => {
    for (const kind of Object.keys(LINES) as DuoLineKind[]) {
      for (let i = 0; i < 12; i++) expect(duoLine(kind, `r${i}`)).not.toMatch(/[{}]|undefined/);
    }
    expect(fill('{p} has played.')).toBe('Your partner has played.');
  });
});

import { describe, expect, it } from 'vitest';
import { lintStrings } from '@/core/copy';
import { CRATES } from '../content/crates';
import { GIFTS } from '../content/gifts';
import { PRESETS } from '../content/otters';
import { FIRST_QUESTIONS, NOTE_PLACEHOLDERS } from '../content/questions';
import { RAFT_NAMES } from '../content/raftNames';
import { COPY_ALLOW, NEWS, STRINGS } from '../strings';

const flat = (prefix: string, items: readonly string[]): Record<string, string> =>
  Object.fromEntries(items.map((text, i) => [`${prefix}.${i + 1}`, text]));

describe('copy', () => {
  it('passes the voice lint', () => {
    expect(lintStrings(STRINGS, COPY_ALLOW)).toEqual([]);
  });
  it('passes the stricter rules for notices and the Wake', () => {
    expect(lintStrings(NEWS, {}, { nudge: true })).toEqual([]);
  });
  it('content banks pass too', () => {
    const bank = {
      ...flat('question', FIRST_QUESTIONS.map((q) => q.text)),
      ...flat('placeholder', NOTE_PLACEHOLDERS),
      ...flat('raft', RAFT_NAMES),
      ...flat('gift', GIFTS.flatMap((g) => [g.name, g.line])),
      ...flat('otter', PRESETS.flatMap((p) => [p.name, p.line])),
      ...flat('crate', CRATES.flatMap((c) => [c.title, ...c.lines, ...c.actions.map((a) => a.label)])),
    };
    expect(lintStrings(bank)).toEqual([]);
  });
});

describe('content banks', () => {
  it('has the quantities the spec asks for, without repeats', () => {
    expect([FIRST_QUESTIONS, NOTE_PLACEHOLDERS, RAFT_NAMES, GIFTS, PRESETS, CRATES].map((b) => b.length)).toEqual([12, 6, 24, 6, 3, 7]);
    expect(new Set(FIRST_QUESTIONS.map((q) => q.id)).size).toBe(12);
    expect(new Set(RAFT_NAMES).size).toBe(24);
    expect(CRATES.map((c) => c.day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it('raft names are 2 to 4 words and fit the field', () => {
    for (const name of RAFT_NAMES) {
      expect(name.length).toBeLessThanOrEqual(24);
      expect(name.split(' ').length).toBeGreaterThanOrEqual(2);
      expect(name.split(' ').length).toBeLessThanOrEqual(4);
    }
  });
});

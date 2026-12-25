import { describe, expect, it } from 'vitest';
import {
  ALL_ROTATING, LEFT_FOR_YOU_LINES, MILESTONE_LINES, REVEAL_CAPTIONS, LINES, TEASER_PLACEHOLDERS, WAITING_LINES,
} from './copy';
import { cleanTeaser } from './logic';
import { MILESTONES } from './model';

describe('copy', () => {
  it('ships the quantities the spec asks for', () => {
    expect(WAITING_LINES).toHaveLength(12);
    expect(LEFT_FOR_YOU_LINES).toHaveLength(8);
    expect(REVEAL_CAPTIONS).toHaveLength(10);
    expect(TEASER_PLACEHOLDERS).toHaveLength(12);
    expect(Object.keys(MILESTONE_LINES).map(Number)).toEqual([...MILESTONES]);
  });
  it('has no duplicates', () => {
    for (const set of [WAITING_LINES, LEFT_FOR_YOU_LINES, REVEAL_CAPTIONS, TEASER_PLACEHOLDERS]) {
      expect(new Set(set.map((s) => s.toLowerCase())).size).toBe(set.length);
    }
  });
  // The dock is a place an otter sits on, not a debt: the one line the spec words this way itself.
  it('never frames an answer as a debt and keeps "shell" for the currency', () => {
    const banned = [/waiting on/i, /hasn['’]t/i, /haven['’]t/i, /\bmissed\b/i, /streak/i, /\bshells?\b/i, /overdue/i, /\bbehind\b/i];
    for (const line of ALL_ROTATING.filter((l) => l !== LINES.dock)) for (const re of banned) expect(line, line).not.toMatch(re);
  });
  it('offers teaser placeholders that are themselves valid teasers', () => {
    for (const t of TEASER_PLACEHOLDERS) expect(cleanTeaser(t)).toEqual({ ok: true, teaser: t });
  });
});

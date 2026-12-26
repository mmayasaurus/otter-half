import { describe, expect, it } from 'vitest';
import { LIMITS } from '../types';
import type { ShelfId } from '../types';
import { ASKS } from './asks';
import { DIP_OPENERS, FREE_OPENERS, PAGE_PRESSED, REVEAL_OPENERS, SET_KEPT, SET_TUCKED } from './lines';
import { PROMPTS } from './prompts';
import { SHELVES } from './shelves';
import { STARTERS } from './starters';
import { SUGGESTED_TAGS } from './tags';

const COUNTS: Record<ShelfId, [total: number, oneLiners: number]> = {
  morning: [20, 8], night: [20, 10], settle: [22, 12], lift: [22, 8], inward: [24, 4], big: [20, 4], us: [22, 6],
};
const banks = { PAGE_PRESSED, FREE_OPENERS, SET_TUCKED, SET_KEPT, REVEAL_OPENERS, DIP_OPENERS };
const everything: string[] = [
  ...PROMPTS.flatMap((p) => [p.text, ...p.leads]),
  ...ASKS.map((a) => a.text), ...Object.values(banks).flat(), ...STARTERS, ...SUGGESTED_TAGS,
  ...SHELVES.flatMap((s) => [s.name, s.blurb]),
];
const unique = (list: readonly string[]): void => expect(new Set(list).size).toBe(list.length);

describe('the question bank', () => {
  it('has 150 questions, with the promised number per shelf and enough one-liners', () => {
    expect(PROMPTS).toHaveLength(150);
    for (const [shelf, [total, short]] of Object.entries(COUNTS)) {
      const own = PROMPTS.filter((p) => p.shelf === shelf);
      expect(own, shelf).toHaveLength(total);
      expect(own.filter((p) => p.lines === 1).length, `${shelf} one-liners`).toBeGreaterThanOrEqual(short);
    }
  });
  it('keeps every id and question unique and every id on its shelf', () => {
    unique(PROMPTS.map((p) => p.id));
    unique(PROMPTS.map((p) => p.text.toLowerCase()));
    for (const p of PROMPTS) expect(p.id).toMatch(new RegExp(`^${p.shelf}-[a-z]+(-[a-z]+){0,2}$`));
  });
  it('stays inside its lengths, with one lead per line', () => {
    for (const p of PROMPTS) {
      expect(p.text.length, p.id).toBeLessThanOrEqual(90);
      expect(p.leads, p.id).toHaveLength(p.lines);
      for (const lead of p.leads) expect(lead.length, p.id).toBeLessThanOrEqual(40);
    }
  });
  it('never asks for a reason, and names nobody', () => {
    for (const p of PROMPTS) expect(p.text, p.id).not.toMatch(/\bwhy\b|\{/i);
  });
});

describe('the other banks', () => {
  it('has the promised quantities', () => {
    const size = (g: string): number => ASKS.filter((a) => a.group === g).length;
    expect([size('general'), size('lift'), size('deep'), size('us'), size('tides'), ASKS.length]).toEqual([8, 6, 6, 4, 4, 28]);
    expect(Object.values(banks).map((b) => b.length)).toEqual([12, 6, 5, 4, 6, 6]);
    expect([STARTERS.length, SUGGESTED_TAGS.length, SHELVES.length]).toEqual([12, 12, 7]);
  });
  it('is unique and short enough', () => {
    unique(ASKS.map((a) => a.id));
    unique(ASKS.map((a) => a.text));
    for (const b of Object.values(banks)) unique(b);
    unique(STARTERS);
    for (const a of ASKS) expect(a.text.length, a.id).toBeLessThanOrEqual(60);
    for (const s of STARTERS) expect(s.length, s).toBeLessThanOrEqual(40);
    for (const t of SUGGESTED_TAGS) expect(t.length, t).toBeLessThanOrEqual(LIMITS.tag);
  });
});

describe('the voice', () => {
  it('uses none of the words this module never uses', () => {
    const banned = /\b(streaks?|missed|failed|lapsed|forgot|overdue|lonely|come back|should|must|pets?)\b/i;
    const clinical = /\b(anxiety|anxious|depress\w*|disorder|symptoms?|therapy|diagnos\w*|trauma|triggers?|cognitive|distortions?|self-harm|mental health)\b/i;
    for (const s of everything) {
      expect(s).not.toMatch(banned);
      expect(s).not.toMatch(clinical);
    }
  });
  it('has no double spaces, straight apostrophes or loose ends', () => {
    for (const s of everything) {
      expect(s).toBe(s.trim());
      expect(s).not.toMatch(/ {2}|'|\.\.\./);
    }
  });
});

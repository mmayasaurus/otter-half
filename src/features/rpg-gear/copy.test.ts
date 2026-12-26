import { describe, expect, it } from 'vitest';
import { lintTemplate } from '@/kits/rpg-ui';
import { BAG_EMPTY, BREAK_LINES, COPY, EMPTY_SLOT, FILTER_EMPTY, FOUND_TAGS, MEND_LINES, NOTE_STARTERS, pick, say, THISTLE, TWIN_FEED } from './copy';

const KEYS = ['partner', 'hero', 'giver', 'finder', 'owner', 'maker', 'who', 'a', 'b', 'n', 'm', 'i', 'item', 'other', 'name', 'twin', 'bonus', 'slot', 'stat',
  'rarity', 'material', 'before', 'after', 'from', 'to', 'have', 'need', 'list'];
const letters = (s: string): number => Array.from(s).length;

describe('copy', () => {
  const sets: Record<string, readonly string[]> = {
    COPY: Object.values(COPY), EMPTY_SLOT: Object.values(EMPTY_SLOT), BAG_EMPTY, FILTER_EMPTY, FOUND_TAGS, BREAK_LINES, MEND_LINES, TWIN_FEED, THISTLE,
    NOTE_STARTERS: NOTE_STARTERS.map((n) => n.text),
  };
  it.each(Object.entries(sets))('%s passes the lint of the domain', (_name, lines) => {
    expect(lines.flatMap((line) => lintTemplate(line, KEYS).map((why) => `${line} -> ${why}`))).toEqual([]);
  });
  it('has the promised amounts, with no line twice', () => {
    expect([NOTE_STARTERS.length, THISTLE.length, FOUND_TAGS.length, BREAK_LINES.length, MEND_LINES.length, TWIN_FEED.length]).toEqual([24, 16, 8, 8, 6, 4]);
    const all = Object.entries(sets).filter(([k]) => k !== 'COPY').flatMap(([, l]) => l);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(NOTE_STARTERS.map((n) => n.id)).size).toBe(24);
  });
  it('keeps to its lengths', () => {
    expect(NOTE_STARTERS.filter((n) => letters(n.text) > 90)).toEqual([]);
    expect(THISTLE.filter((l) => letters(l) > 80)).toEqual([]);
    // The feed cuts a line at 90 characters; ordinary names and the longest Twin name have to fit.
    expect(TWIN_FEED.map((l) => say(l, { a: 'Marigold', b: 'Peppercorn', twin: 'Pencil and Sharpener' })).filter((l) => letters(l) > 90)).toEqual([]);
  });
  it('picks the same line for the same key', () => {
    expect(pick(THISTLE, '2026-01-01bench')).toBe(pick(THISTLE, '2026-01-01bench'));
    expect(say(COPY.tidyCard, { n: 1 })).toBe('One spare could be rope and glass by now.');
    expect(say(COPY.tidyCard, { n: 7 })).toBe('7 spares could be rope and glass by now.');
    expect(say(COPY.pickedUpBy, { finder: COPY.you })).toBe('Picked up by you');
  });
});

import { describe, expect, it } from 'vitest';
import { cleanLine, cleanTitle, clip, clipUnits, countChars, fits, lastWords, sliver } from './text';
import type { Kept } from './text';
import { keptPages } from './book';
import { linesOf, yarnOf } from './fixtures';

describe('cleaning', () => {
  it('turns line breaks and runs of space into single spaces', () => {
    expect(cleanLine('  One\r\n\ttwo \u2028 three  ')).toBe('One two three');
    expect(cleanTitle('\nThe  Soggy\nHeist ')).toBe('The Soggy Heist');
  });
  it('drops control and direction characters but keeps emoji whole', () => {
    expect(cleanLine('a\u0000b\u0007c\u202Ed\u200Be')).toBe('abcde');
    expect(cleanLine('👩‍🚀 ok 🦦')).toBe('👩‍🚀 ok 🦦');
  });
  it('leaves markup alone, as text', () => {
    expect(cleanLine('<b>Hi</b> **there**')).toBe('<b>Hi</b> **there**');
  });
  it('counts code points and keeps to the limits', () => {
    expect(countChars('🦦🦦')).toBe(2);
    expect([fits('a', 2, 240), fits('🦦🦦', 2, 240), fits('🦦'.repeat(240), 2, 240), fits('a'.repeat(241), 2, 240)]).toEqual([false, true, true, false]);
  });
  it('clips to a length, with the dots inside it', () => {
    expect(clip('short', 10)).toBe('short');
    expect(countChars(clip('🦦'.repeat(20), 10))).toBe(10);
    expect(clip('one two three', 8)).toBe('one two…');
    expect([clipUnits('short', 5), clipUnits('one two three', 8)]).toEqual(['short', 'one two…']);
    expect(clipUnits('🦦'.repeat(20), 10)).toBe('🦦🦦🦦🦦…');
  });
});

describe('the sliver', () => {
  const pages: Kept[] = [{ turn: 0, by: null, text: 'The tide came in early.' }, { turn: 1, by: 'a', text: 'And it brought, of all things, a piano.' }];
  it('shows a blank page when there is nothing before', () => {
    for (const vis of ['line', 'words', 'all'] as const) expect(sliver([], vis)).toEqual({ kind: 'blank' });
  });
  it('shows only the last line', () => {
    expect(sliver(pages.slice(0, 1), 'line')).toEqual({ kind: 'line', text: 'The tide came in early.' });
    expect(sliver(pages, 'line')).toEqual({ kind: 'line', text: pages[1]!.text });
  });
  it('shows the last five words, with their punctuation', () => {
    expect(sliver(pages, 'words')).toEqual({ kind: 'words', text: 'of all things, a piano.', clipped: true });
    expect(lastWords('Five words fit in full.')).toEqual({ text: 'Five words fit in full.', clipped: false });
    expect(lastWords('Now six words do not fit.')).toEqual({ text: 'six words do not fit.', clipped: true });
  });
  it('shows everything, in order', () => {
    expect(sliver(pages, 'all')).toEqual({ kind: 'all', pages });
  });
  it('falls back past a lifted line, down to the opener and the blank page', () => {
    const yarn = yarnOf(2);
    const seen = (patch: Parameters<typeof linesOf>[1], y = yarn) => sliver(keptPages(y, linesOf(2, patch), 3), 'line');
    expect(seen({})).toEqual({ kind: 'line', text: 'Line 2.' });
    expect(seen({ 2: { text: null, lifted: 1 } })).toEqual({ kind: 'line', text: 'Line 1.' });
    expect(seen({ 1: { text: null }, 2: { text: null } })).toEqual({ kind: 'line', text: 'The tide came in early.' });
    expect(seen({ 1: { text: null }, 2: { text: null } }, yarnOf(2, { opener: null }))).toEqual({ kind: 'blank' });
  });
});

import { describe, expect, it } from 'vitest';
import { cleanPhrase, glyphProblems, phraseProblems, shifted, toConfig } from './compose';
import type { Offer, Tier } from './types';
import { secretOf } from './veil';

const own = (tier: Tier, more: Partial<Offer> = {}): Offer => ({ text: 'sunday pancakes', tier, cat: 'own', src: 'own', ...more });
const KEYS = ['🌙', '💤', '🛏️', '🍳', '🥞', '☀️', '🌧️'];
const known = (e: string) => KEYS.includes(e);

describe('phrases of our own', () => {
  it('cleans', () => {
    expect(cleanPhrase('  Hello,\n big_world!! 🎉 ')).toBe('Hello big world');
    expect(cleanPhrase("the cat's hide-and-seek")).toBe("the cat's hide-and-seek");
    expect(cleanPhrase('cafe\u0301')).toBe('café');
  });
  it('explains', () => {
    expect(phraseProblems('sunday pancakes')).toEqual([]);
    expect(phraseProblems('!')).toEqual(['Two letters at least.']);
    expect(phraseProblems('one two three four five six')).toEqual(['Five words at most.']);
    expect(phraseProblems('x'.repeat(41))).toEqual(['Shorter, please: 40 characters.']);
  });
});

describe('glyphProblems', () => {
  it('keeps to the budget of each value', () => {
    for (const [tier, max] of [[1, 4], [2, 5], [3, 6]] as const) {
      const d = (n: number) => ({ pick: own(tier), glyph: Array<string>(n).fill('🌙'), spares: [] });
      expect(glyphProblems(d(2), known)).toEqual(['too-few']);
      expect(glyphProblems(d(3), known)).toEqual([]);
      expect(glyphProblems(d(max), known)).toEqual([]);
      expect(glyphProblems(d(max + 1), known)).toEqual(['too-many']);
    }
  });
  it('knows barred, unknown and too many spares', () => {
    const pick = own(3, { ban: ['🌧️'] });
    expect(glyphProblems({ pick, glyph: ['🌙', '🌙', '🌙'], spares: ['🌧️'] }, known)).toEqual(['barred']);
    expect(glyphProblems({ pick, glyph: ['🌙', '🌙', '🦖'], spares: [] }, known)).toEqual(['unknown']);
    expect(glyphProblems({ pick, glyph: ['🌙', '🌙', '🌙'], spares: ['🌙', '🌙', '🌙'] }, known)).toEqual(['spares']);
    expect(glyphProblems({ glyph: [], spares: [] }, known)).toEqual(['no-phrase']);
  });
});

describe('toConfig', () => {
  const pick: Offer = { id: 'egm-0001', text: 'breakfast in bed', tier: 2, cat: 'food', src: 'card', alts: ['bed breakfast'] };
  it('covers the phrase and the spares', () => {
    const c = toConfig({ rid: 'r', glyph: ['🍳', '🥞', '🛏️'], spares: ['☀️'], pick });
    expect(JSON.stringify(c)).not.toMatch(/breakfast|☀️|egm/);
    expect(c).toMatchObject({ value: 2, cat: 'food', src: 'card', shape: [{ n: 9 }, { w: 'in' }, { n: 3 }] });
    expect('set' in c).toBe(false);
    expect(secretOf(c)).toEqual({ a: 'breakfast in bed', alts: ['bed breakfast'], spares: ['☀️'], card: 'egm-0001' });
  });
  it('knows its place in a trade', () => {
    expect(toConfig({ rid: 's.a.2', glyph: [], spares: [], pick, set: 's', slot: 2 })).toMatchObject({ set: 's', slot: 2 });
  });
});

it('shifted moves by one and never falls off', () => {
  expect(shifted(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
  expect(shifted(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
  expect(shifted(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
});

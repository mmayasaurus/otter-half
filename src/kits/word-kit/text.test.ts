import { describe, expect, it } from 'vitest';
import { hashSeed } from './hash';
import { MARK_LABEL, MARK_RANK, isSolved, letterMask, letterPattern, scoreGuess, sharedLetterCount } from './marks';
import { normalizePhrase, normalizeWord } from './normalize';
import { LETTER_WEIGHTS, RING_SCORE, TRACE_SCORE, VOWELS, letterAt } from './scoring';
import { derivedStems, formStems, sharesStem, stems } from './stems';

describe('normalizeWord', () => {
  it.each([
    [' Tide ', 'tide'], ['Café', 'cafe'], ['NAÏVE', 'naive'], ['é'.normalize('NFD'), 'e'], ['a'.repeat(32), 'a'.repeat(32)],
  ])('%j becomes %j', (raw, word) => expect(normalizeWord(raw)).toBe(word));

  it.each(['', '   ', 'ti-de', "it's", 'two words', 'b4', 'ß', 'øre', 'рak', '海', 'a'.repeat(33)])('%j is not a word', (raw) =>
    expect(normalizeWord(raw)).toBeNull(),
  );
});

describe('normalizePhrase', () => {
  it('hides letters and keeps everything else', () => {
    expect(normalizePhrase('  Meet me at the  cove, 7pm!  ')).toEqual({
      shape: '____ __ __ ___ ____, 7__!', letters: 'meetmeatthecovepm',
    });
  });
  it('turns a typed underscore into a hyphen, so "_" always means a hidden letter', () => {
    expect(normalizePhrase('a_b')).toEqual({ shape: '_-_', letters: 'ab' });
  });
  it('keeps digits, emoji and other scripts visible and collapses whitespace', () => {
    expect(normalizePhrase('Crème\n\tbrûlée 🦦 한 2')).toEqual({ shape: '_____ ______ 🦦 한 2', letters: 'cremebrulee' });
  });
});

describe('hashSeed', () => {
  it('matches the golden values on every phone', () => {
    expect(hashSeed()).toBe(2166136261);
    expect(hashSeed('a')).toBe(3826002220);
    expect(hashSeed('foobar')).toBe(3214735720);
    expect(hashSeed('otter', 'half')).toBe(93891314);
    expect(hashSeed('é')).toBe(513665217);
  });
  it('joins its parts with a bar', () => expect(hashSeed('a', 'b')).toBe(hashSeed('a|b')));
});

describe('scoreGuess', () => {
  const short = { A: 'anchored', d: 'adrift', '-': 'gone' } as const;
  it.each([
    ['abbey', 'babes', 'ddAA-'], ['level', 'eerie', 'dA---'], ['llama', 'mamma', '-d-AA'], ['geese', 'eerie', 'dA--A'],
    ['sassy', 'glass', '--dAd'], ['otter', 'total', 'ddA--'], ['rebel', 'level', '-A-AA'],
  ])('%s against %s', (answer, guess, marks) => {
    const expected = [...marks].map((ch) => short[ch as keyof typeof short]);
    expect(scoreGuess(answer, guess)).toEqual(expected);
    expect(expected.filter((mark) => mark !== 'gone')).toHaveLength(sharedLetterCount(answer, guess));
  });
  it('refuses words of different lengths', () => expect(() => scoreGuess('otter', 'otters')).toThrow(RangeError));
});

describe('mark helpers', () => {
  it('knows a solved row', () => {
    expect(isSolved(scoreGuess('tide', 'tide'))).toBe(true);
    expect(isSolved(scoreGuess('tide', 'tied'))).toBe(false);
    expect(isSolved([])).toBe(false);
  });
  it('ranks and labels all three marks', () => {
    expect(MARK_RANK.anchored).toBeGreaterThan(MARK_RANK.adrift);
    expect(MARK_RANK.adrift).toBeGreaterThan(MARK_RANK.gone);
    expect(MARK_LABEL).toEqual({
      anchored: 'right letter, right place', adrift: 'in the word, wrong place', gone: 'not in the word',
    });
  });
  it('counts shared letters', () => {
    expect(sharedLetterCount('otter', 'total')).toBe(3);
    expect(sharedLetterCount('llama', 'mamma')).toBe(3);
    expect(sharedLetterCount('abc', 'xyz')).toBe(0);
    expect(sharedLetterCount('tee', 'letter')).toBe(3);
  });
  it('builds masks and patterns', () => {
    expect(letterMask('aab')).toBe(3);
    expect(letterMask('z')).toBe(1 << 25);
    expect(letterMask('A-1')).toBe(0);
    expect(letterPattern('otter')).toBe('abbcd');
    expect(letterPattern('level')).toBe('abcba');
    expect(letterPattern('')).toBe('');
  });
});

describe('scoring', () => {
  it('scores traces by length', () => {
    expect([0, 2, 3, 4, 5, 6, 7, 8, 15].map(TRACE_SCORE)).toEqual([0, 0, 1, 2, 4, 6, 9, 13, 13]);
  });
  it('scores ring words, with a bonus for the full bloom', () => {
    expect(['tie', 'tide', 'tided', 'tiding', 'blanket'].map((w) => RING_SCORE(w, false))).toEqual([0, 1, 3, 5, 7]);
    expect(RING_SCORE('blanket', true)).toBe(15);
    expect(RING_SCORE('tie', true)).toBe(0);
  });
  it('has weights for the whole alphabet that sum to 1000', () => {
    expect(Object.keys(LETTER_WEIGHTS).sort().join('')).toBe('abcdefghijklmnopqrstuvwxyz');
    expect(Object.values(LETTER_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(1000);
    expect([...VOWELS]).toEqual(['a', 'e', 'i', 'o', 'u']);
  });
  it('draws each letter exactly as often as its weight', () => {
    expect(letterAt(0)).toBe('a');
    expect(letterAt(0.999)).toBe('z');
    expect(letterAt(1)).toBe('z');
    const counts: Record<string, number> = {};
    for (let i = 0; i < 1000; i++) counts[letterAt((i + 0.5) / 1000)] = (counts[letterAt((i + 0.5) / 1000)] ?? 0) + 1;
    expect(counts).toEqual({ ...LETTER_WEIGHTS });
  });
});

describe('stems', () => {
  it.each([
    ['cats', ['cat']], ['boxes', ['boxe', 'box']], ['parties', ['partie', 'parti', 'party']], ['glass', []], ['gas', []],
    ['stopped', ['stoppe', 'stopp', 'stop']], ['tried', ['trie', 'tri', 'try']], ['dying', ['die']],
    ['hopping', ['hopp', 'hoppe', 'hop']], ['sing', []], ['agreed', ['agree', 'agre']],
  ])('%s → %j', (word, expected) => expect(stems(word)).toEqual(expected));

  it('derives -er, -est and -ly for the deep-find rule', () => {
    expect(derivedStems('baker')).toEqual(['bake', 'bak']);
    expect(derivedStems('happiest')).toContain('happy');
    expect(derivedStems('bigger')).toContain('big');
    expect(derivedStems('quickly')).toEqual(['quick']);
    expect(derivedStems('easily')).toContain('easy');
    expect(derivedStems('otter')).toEqual(['otte', 'ott']);
  });
  it('lists every possible base of a form, longest first', () => {
    expect(formStems('spices')).toEqual(['spice', 'spic']);
    expect(formStems('hives')).toEqual(['hive', 'hiv']);
    expect(formStems('ladies')).toContain('lady');
    expect(formStems('bigger')).toContain('big');
    // One letter shorter must still leave a word of three.
    expect(formStems('adds')).toEqual(['add']);
    expect(formStems('skill')).toEqual([]);
  });
  it.each([
    'cat/cats', 'box/boxes', 'party/parties', 'bake/baked', 'bake/baking', 'stop/stopped', 'walked/walking', 'die/dying', 'try/tried',
  ])('%s share a stem', (pair) => {
    const [a, b] = pair.split('/');
    expect(sharesStem(a, b)).toBe(true);
    expect(sharesStem(b, a)).toBe(true);
  });
  it.each(['cats/cast', 'car/care', 'sing/sang', 'hope/hopping', 'tide/tide'])('%s do not', (pair) => {
    const [a, b] = pair.split('/');
    expect(sharesStem(a, b)).toBe(false);
  });
});

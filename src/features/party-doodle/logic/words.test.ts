import { describe, expect, it } from 'vitest';
import { blanksLabel, cleanWord, letterCount, maskOf, maxHints, shapeText, wordProblems } from './words';

describe('words', () => {
  it('cleans an own word', () => {
    expect(cleanWord('  Grandma’s   Hat ')).toBe("grandma's hat");
  });
  it('accepts and refuses own words', () => {
    for (const ok of ['ox', 'our old blue car', "sam's jack-in-the-box", 'crème brûlée', 'a'.repeat(30)]) expect(wordProblems(ok), ok).toEqual([]);
    for (const bad of ['', ' ', 'x', 'a'.repeat(31), 'one two three four five', 'route 66', 'hi!', "-'"]) expect(wordProblems(bad), bad).not.toEqual([]);
  });
  it('counts letters only', () => {
    expect(letterCount("writer's block")).toBe(12);
    expect(letterCount('jack-in-the-box')).toBe(12);
    expect(letterCount('déjà vu')).toBe(6);
  });
  it('gives hints by length', () => {
    expect([2, 3, 4, 5, 6, 20].map(maxHints)).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it('masks without leaking a hidden letter', () => {
    const cells = maskOf("ox's jug-é", [0]);
    expect(cells.map((c) => c.kind).join(' ')).toBe('shown blank mark blank gap blank blank blank mark blank');
    expect(cells.filter((c) => c.kind === 'blank').every((c) => c.ch === '')).toBe(true);
    expect(cells[0]!.ch).toBe('o');
  });
  it('says the shape and the hinted letters', () => {
    expect(shapeText('traffic jam')).toBe('2 words: 7 letters and 3 letters');
    expect(shapeText('kite')).toBe('1 word: 4 letters');
    expect(shapeText('two left feet')).toBe('3 words: 3 letters, 4 letters and 4 letters');
    expect(blanksLabel('traffic jam', [0])).toBe('Answer: 2 words, 7 letters and 3 letters; first letter T');
    expect(blanksLabel('traffic jam', [8, 0])).toBe('Answer: 2 words, 7 letters and 3 letters; first letter T; eighth letter J');
  });
});

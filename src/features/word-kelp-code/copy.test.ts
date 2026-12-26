import { describe, expect, it } from 'vitest';
import { PROMPTS, T, VERDICTS, WAITING, diffWords, fill, guessWord, owns, pickLine, resultLine, rowQuip } from './copy';

describe('copy', () => {
  it('has complete decks without repeats', () => {
    expect(Object.values(VERDICTS).map((deck) => deck.length)).toEqual(Array(8).fill(3));
    expect(PROMPTS).toHaveLength(40);
    expect(new Set(PROMPTS.map((p) => p.id)).size).toBe(40);
    expect(WAITING).toHaveLength(12);
    const all = [...Object.values(VERDICTS).flat(), ...PROMPTS.map((p) => p.text), ...WAITING];
    expect(new Set(all).size).toBe(all.length);
  });
  it('fills every placeholder a deck uses', () => {
    const vars = { partner: 'Robin', diff: 'one guess', guesses: '4 guesses' };
    for (const line of [...Object.values(VERDICTS).flat(), ...PROMPTS.map((p) => p.text), ...WAITING]) expect(fill(line, vars)).not.toMatch(/[{}]/);
    expect(T.tagline).toBe('Hide a word. Crack theirs.');
  });
  it('picks one line per duel, always the same', () => {
    expect(pickLine(['m1', 'win'], VERDICTS.win)).toBe(pickLine(['m1', 'win'], VERDICTS.win));
  });
  it('counts and possesses', () => {
    expect([1, 2, 4].map(diffWords)).toEqual(['one guess', 'two guesses', '4 guesses']);
    expect([guessWord(1), guessWord(3), owns('Robin'), owns('Iris')]).toEqual(['1 guess', '3 guesses', "Robin's", "Iris'"]);
  });
  it('tells the feed who won, and leaves draws to their own moment', () => {
    expect(resultLine('win', 'Robin')).toBe('won Kelp Code against Robin');
    expect(resultLine('only-them', 'Robin')).toBe('played Kelp Code, and Robin took this one');
    expect(resultLine('called-off-me', 'Robin')).toMatch(/^called off/);
    expect([resultLine('in-sync', 'Robin'), resultLine('both-away', 'Robin'), resultLine('called-off-them', 'Robin')]).toEqual([null, null, null]);
  });
  it('quips at most once per guess', () => {
    expect(rowQuip(['anchored', 'anchored'], 1, 9)).toMatch(/^First try/);
    expect(rowQuip(['gone', 'gone', 'gone'], 3, 7)).toMatch(/^Clean miss/);
    expect(rowQuip(['adrift', 'adrift', 'adrift'], 3, 7)).toMatch(/^Every letter/);
    expect(rowQuip(['anchored', 'anchored', 'gone'], 3, 7)).toMatch(/twitching/);
    expect(rowQuip(['gone', 'gone', 'gone'], 9, 1)).toMatch(/^Last one/);
    expect(rowQuip(['gone', 'anchored', 'gone', 'adrift'], 3, 7)).toBeNull();
    expect(rowQuip(['gone', 'gone', 'gone'], 10, 0)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { sealPhrase } from '@/kits/word-kit';
import { cipherWords, completeWords, pieces, tideWords, wordLabel } from './cells';
import { capsOf } from './seal';

const flat = (words: ReturnType<typeof tideWords>) => words.map((w) => w.cells.map((c) => (c.letter ? c.text || '_' : c.text)).join('')).join(' ');

describe('the paper', () => {
  const text = "You're right, 7 times 👍🏽!";
  it('prints everything but the hidden letters, in their real case', () => {
    const show = (open: string[]) => flat(tideWords(sealPhrase(text, 's'), capsOf(text), new Set(open)));
    expect(show([])).toBe("___'__ _____, 7 _____ 👍🏽!");
    expect(show(['y', 't'])).toBe("Y__'__ ____t, 7 t____ 👍🏽!");
    expect(show([...'youreightms'])).toBe(text);
  });
  it('keeps an emoji in one cell and counts letters only', () => {
    const words = tideWords(sealPhrase(text, 's'), [], new Set());
    expect(words.at(-1)!.cells).toHaveLength(2);
    expect(words.map((w) => w.letters)).toEqual([5, 5, 0, 5, 0]);
  });
  it('numbers the copies of a letter', () => {
    const cells = tideWords(sealPhrase('eel tee', 's'), [], new Set(['e'])).flatMap((w) => w.cells).filter((c) => c.text === 'e');
    expect(cells.map((c) => c.nth)).toEqual([0, 1, 2, 3]);
  });
  it('shows guesses over a cipher in the case of the text', () => {
    const words = cipherWords("Qwq, w'e!", { q: 't' });
    expect(flat(words)).toBe("T_t, _'_!");
    expect(words[0].cells[0]).toMatchObject({ cipher: 'q', cipherText: 'Q' });
    expect([...completeWords(cipherWords('qq we', { q: 't', w: 'a', e: 'a' }), new Set(['a']))]).toEqual([0]);
  });
  it('breaks a long word with room for the mark', () => {
    const cells = tideWords(sealPhrase('a'.repeat(30), 's'), [], new Set())[0].cells;
    const rows = pieces(cells, 13);
    expect(rows.map((r) => r.length)).toEqual([12, 12, 6]);
    expect(pieces(cells, 30)).toHaveLength(1);
  });
  it('speaks one word at a time', () => {
    expect(wordLabel(tideWords(sealPhrase('be there', 's'), [], new Set(['e']))[1], 2, 'tide')).toBe('Word 2 of 2, five letters: blank, blank, E, blank, E.');
    expect(wordLabel(cipherWords('qwq', { w: 'e' })[0], 1, 'cipher')).toBe('Word 1 of 1, three letters: Q, W guessed as E, Q.');
  });
});

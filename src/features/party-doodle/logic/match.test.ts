import { describe, expect, it } from 'vitest';
import { closeEnough } from '@/kits/party-play-kit';
import { GIVES_IT_AWAY, ONE_WORD_PER_BOX, clueProblems, isWarm, osaDistance } from './match';

describe('osaDistance', () => {
  it('counts edits and swaps', () => {
    expect(osaDistance('', 'abc')).toBe(3);
    expect(osaDistance('kite', 'kiet')).toBe(1);
    expect(osaDistance('kitten', 'sitting')).toBe(3);
  });
});

describe('isWarm', () => {
  it.each([
    ['traffic light', 'traffic jam', []],
    ['castle', 'sandcastle', []],
    ['sandcastles party', 'sandcastle', []],
    ['snale', 'snail', []],
    ['a long couch', 'sofa', ['couch', 'big couch']],
  ])('%s is warm for %s', (guess, answer, alts) => expect(isWarm(guess, answer, alts)).toBe(true));
  it.each([
    ['horse', 'giraffe', []],
    ['cat', 'sun', []],
    ['kit', 'key', []],
    ['an old jar', 'traffic jam', []],
    ['...', 'kite', []],
  ])('%s is cold for %s', (guess, answer, alts) => expect(isWarm(guess, answer, alts)).toBe(false));
  it('is only asked about guesses that are not hits', () => {
    expect(closeEnough('snails', 'snail')).toBe(true);
    expect(closeEnough('snale', 'snail')).toBe(false);
  });
});

describe('clueProblems', () => {
  const check = (...words: string[]) => clueProblems(words, 'lighthouse', ['beacon']);
  it('lets sideways words and empty boxes through', () => {
    expect(check('tall', 'stripy', '')).toEqual([null, null, null]);
    expect(check("sailor's", 'by-the-sea')).toEqual([null, null]);
  });
  it('refuses words that give it away', () => {
    expect(check('lighthouse', 'light', 'beacon')).toEqual([GIVES_IT_AWAY, GIVES_IT_AWAY, GIVES_IT_AWAY]);
    expect(check('beacom', 'lighthouses')).toEqual([GIVES_IT_AWAY, GIVES_IT_AWAY]);
    expect(clueProblems(['jam'], 'traffic jam', [])).toEqual([GIVES_IT_AWAY]);
    expect(clueProblems(['rainbow'], 'rain bow', [])).toEqual([GIVES_IT_AWAY]);
  });
  it('allows a near word when the answer word is short', () => {
    expect(clueProblems(['bite'], 'kite', [])).toEqual([null]);
  });
  it('checks the form of each word', () => {
    expect(check('two words')).toEqual([ONE_WORD_PER_BOX]);
    expect(check('x')[0]).toBeTruthy();
    expect(check('a'.repeat(17))[0]).toBeTruthy();
    expect(check('a'.repeat(16))[0]).toBeNull();
    expect(check('sea2')[0]).toBeTruthy();
    expect(check('Tall', 'tall')).toEqual([null, expect.any(String)]);
  });
});

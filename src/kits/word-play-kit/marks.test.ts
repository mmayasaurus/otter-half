import { describe, expect, it } from 'vitest';
import type { Mark } from '@/kits/word-kit';
import { guessLabel, MARK_RANK, mergeKeyMarks, resultGlyphText, resultLabel, strongerMark, tileLabel } from './marks';

const A: Mark = 'anchored';
const D: Mark = 'adrift';
const G: Mark = 'gone';

describe('strongerMark', () => {
  it('orders anchored over adrift over gone, whichever comes first', () => {
    expect(MARK_RANK).toEqual({ gone: 1, adrift: 2, anchored: 3 });
    for (const [a, b, best] of [[A, D, A], [A, G, A], [D, G, D]] as const) {
      expect(strongerMark(a, b)).toBe(best);
      expect(strongerMark(b, a)).toBe(best);
      expect(strongerMark(a, a)).toBe(a);
    }
  });
  it('treats undefined as no information', () => {
    expect(strongerMark(undefined, G)).toBe(G);
    expect(strongerMark(G, undefined)).toBe(G);
    expect(strongerMark(undefined, undefined)).toBeUndefined();
  });
});

describe('mergeKeyMarks', () => {
  it('never downgrades a key', () => {
    const keys = mergeKeyMarks(['crane', 'cabin'], [[A, G, D, G, G], [G, D, G, G, G]]);
    expect(keys).toEqual({ c: A, r: G, a: D, n: G, e: G, b: G, i: G });
  });
  it('takes the best mark of a letter used twice in one guess', () => {
    expect(mergeKeyMarks(['geese'], [[G, D, A, G, G]])).toEqual({ g: G, e: A, s: G });
    expect(mergeKeyMarks(['geese'], [[G, A, G, G, D]]).e).toBe(A);
  });
  it('leaves out letters that were never marked, and guesses without marks', () => {
    const keys = mergeKeyMarks(['tide', 'moon'], [[A, A, A, A]]);
    expect(Object.keys(keys).sort()).toEqual(['d', 'e', 'i', 't']);
  });
  it('reads uppercase guesses', () => {
    expect(mergeKeyMarks(['AT'], [[A, G]])).toEqual({ a: A, t: G });
  });
});

describe('result text', () => {
  it('draws one line per guess', () => {
    expect(resultGlyphText([[A, D, G], [A, A, A]])).toBe('■≈·\n■■■');
    expect(resultGlyphText([])).toBe('');
  });
  it('reads a solve aloud without letters', () => {
    expect(resultLabel([[A, D, D, G, G], [G, G, G, G, G], [A, A, A, A, A]])).toBe(
      '3 guesses. Guess 1: 1 anchored, 2 adrift. Guess 2: all gone. Guess 3: all anchored.',
    );
    expect(resultLabel([[A, G]])).toBe('1 guess. Guess 1: 1 anchored.');
  });
});

describe('tileLabel', () => {
  it('builds the full sentence in order', () => {
    expect(tileLabel({ letter: 'a', mark: A, state: 'picked', ownerName: 'Sam', value: 3 })).toBe('letter A, anchored, picked, placed by Sam, worth 3');
  });
  it('handles empty, ghost, locked and qu', () => {
    expect(tileLabel({})).toBe('empty');
    expect(tileLabel({ letter: '', state: 'ghost' })).toBe('empty');
    expect(tileLabel({ letter: 'b', state: 'ghost' })).toBe('letter B, hidden');
    expect(tileLabel({ letter: 'qu', state: 'locked' })).toBe('letter Qu, locked');
    expect(tileLabel({ letter: 'a', state: 'idle', value: 0 })).toBe('letter A, worth 0');
  });
  it('reads a whole guess', () => {
    expect(guessLabel(['c', 'r', 'a'], [A, G, D])).toBe('C anchored, R gone, A adrift');
  });
});

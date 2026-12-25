import { LETTER_WEIGHTS } from './data/manifest';
import type { Word } from './types';

export { LETTER_WEIGHTS };
export const VOWELS = 'aeiou' as const;

const TRACE = [0, 0, 0, 1, 2, 4, 6, 9, 13];

/** Trace and rack score by letters: 3 → 1, 4 → 2, 5 → 4, 6 → 6, 7 → 9, 8 or more → 13. */
export const TRACE_SCORE = (length: number): number =>
  length < 3 || Number.isNaN(length) ? 0 : TRACE[Math.min(Math.floor(length), 8)];

/** Ring score: 4 letters 1, then +2 per letter; a full bloom (all the ring's letters) adds 8. */
export const RING_SCORE = (word: Word, usesAllLetters: boolean): number =>
  word.length < 4 ? 0 : 1 + 2 * (word.length - 4) + (usesAllLetters ? 8 : 0);

/** A letter drawn by LETTER_WEIGHTS from u in [0, 1). letterAt(0) is 'a', letterAt(0.999) is 'z'. */
export function letterAt(u: number): string {
  const target = Math.min(Math.max(u, 0), 1) * 1000;
  let sum = 0;
  for (let code = 97; code < 123; code++) {
    const ch = String.fromCharCode(code);
    sum += LETTER_WEIGHTS[ch] ?? 0;
    if (sum > target) return ch;
  }
  return 'z';
}

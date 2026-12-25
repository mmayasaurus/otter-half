import type { Mark, Word } from './types';

/** Keyboard precedence: the better mark wins. */
export const MARK_RANK: Readonly<Record<Mark, number>> = Object.freeze({ anchored: 2, adrift: 1, gone: 0 });

/** Screen-reader wording. Every game uses these strings, so the marks have one name everywhere. */
export const MARK_LABEL: Readonly<Record<Mark, string>> = Object.freeze({
  anchored: 'right letter, right place',
  adrift: 'in the word, wrong place',
  gone: 'not in the word',
});

/** Letter feedback, correct for repeated letters. Throws RangeError when the lengths differ. */
export function scoreGuess(answer: Word, guess: Word): Mark[] {
  if (answer.length !== guess.length) {
    throw new RangeError(`scoreGuess needs words of equal length (${answer.length} and ${guess.length})`);
  }
  const marks: Mark[] = new Array<Mark>(guess.length).fill('gone');
  const spare = new Map<string, number>();
  for (let i = 0; i < answer.length; i++) {
    if (answer[i] === guess[i]) marks[i] = 'anchored';
    else spare.set(answer[i], (spare.get(answer[i]) ?? 0) + 1);
  }
  for (let i = 0; i < guess.length; i++) {
    if (marks[i] === 'anchored') continue;
    const left = spare.get(guess[i]) ?? 0;
    if (left > 0) {
      marks[i] = 'adrift';
      spare.set(guess[i], left - 1);
    }
  }
  return marks;
}

/** Every mark is 'anchored' (and there is at least one). */
export function isSolved(marks: readonly Mark[]): boolean {
  return marks.length > 0 && marks.every((mark) => mark === 'anchored');
}

/** Multiset overlap, positions ignored: ('otter', 'total') → 3. */
export function sharedLetterCount(a: Word, b: Word): number {
  const counts = new Map<string, number>();
  for (const ch of a) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let shared = 0;
  for (const ch of b) {
    const left = counts.get(ch) ?? 0;
    if (left > 0) {
      shared++;
      counts.set(ch, left - 1);
    }
  }
  return shared;
}

/** OR of 1 << (code - 97) over the letters; anything that is not a-z is ignored. */
export function letterMask(word: string): number {
  let mask = 0;
  for (let i = 0; i < word.length; i++) {
    const code = word.charCodeAt(i) - 97;
    if (code >= 0 && code < 26) mask |= 1 << code;
  }
  return mask;
}

/** The repeated-letter pattern: 'otter' → 'abbcd', 'level' → 'abcba'. */
export function letterPattern(word: string): string {
  const seen = new Map<string, string>();
  let pattern = '';
  for (const ch of word) {
    let symbol = seen.get(ch);
    if (symbol === undefined) {
      symbol = String.fromCharCode(97 + seen.size);
      seen.set(ch, symbol);
    }
    pattern += symbol;
  }
  return pattern;
}

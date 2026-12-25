// Answers as strings: cleaning, checking, counting letters and masking (spec 4.2, 4.4, 9). Pure.
import { OWN_WORD_MAX } from '../config';

const LETTER = /[\p{L}\p{N}]/u;
export const isLetter = (ch: string): boolean => LETTER.test(ch);

export function cleanWord(text: string): string {
  return text.normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Why an own word cannot be used; empty when it is fine. */
export function wordProblems(text: string): string[] {
  const word = cleanWord(text);
  const length = Array.from(word).length;
  const out: string[] = [];
  if (length < 2) out.push('Type a word first.');
  if (length > OWN_WORD_MAX) out.push(`Keep it to ${OWN_WORD_MAX} characters.`);
  if (word.split(' ').length > 4) out.push('Four words at most.');
  if (/[^\p{L}\p{M} '-]/u.test(word)) out.push('Letters only, no numbers or symbols.');
  else if (length >= 2 && Array.from(word).filter(isLetter).length < 2) out.push('It needs at least two letters.');
  return out;
}

export const letterCount = (answer: string): number => Array.from(answer).filter(isLetter).length;

export function maxHints(letters: number): 0 | 1 | 2 {
  return letters <= 3 ? 0 : letters <= 5 ? 1 : 2;
}

/** Indexes (by character) of the letters of an answer. */
export function letterPositions(answer: string): number[] {
  return Array.from(answer).flatMap((ch, i) => (isLetter(ch) ? [i] : []));
}

export interface MaskCell { ch: string; kind: 'shown' | 'blank' | 'gap' | 'mark' }

/** One cell per character. Hidden letters carry no character at all. */
export function maskOf(answer: string, hints: readonly number[]): MaskCell[] {
  return Array.from(answer).map((ch, i): MaskCell => {
    if (isLetter(ch)) return hints.includes(i) ? { ch, kind: 'shown' } : { ch: '', kind: 'blank' };
    return ch === ' ' ? { ch, kind: 'gap' } : { ch, kind: 'mark' };
  });
}

const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
const listed = (items: string[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** "2 words: 7 letters and 3 letters" */
export function shapeText(answer: string): string {
  const words = answer.split(' ').filter(Boolean);
  return `${count(words.length, 'word')}: ${listed(words.map((w) => count(letterCount(w), 'letter')))}`;
}

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** The blanks row as one sentence, hinted letters included. */
export function blanksLabel(answer: string, hints: readonly number[]): string {
  const chars = Array.from(answer);
  const letters = letterPositions(answer);
  const shown = [...hints].sort((a, b) => a - b).map((at) => {
    const n = letters.indexOf(at);
    return `${ORDINALS[n] ?? `${n + 1}th`} letter ${chars[at]!.toUpperCase()}`;
  });
  return [`Answer: ${shapeText(answer).replace(':', ',')}`, ...shown].join('; ');
}

export const capitalised = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

// What a clue may look like (spec 4.2). Only length blocks; everything else is one friendly hint.
import { CLUE_MAX_CHARS, CLUE_MAX_WORDS } from '../config';
import { INTENSITY_WORDS, NUMBER_WORDS, POSITION_WORDS, STOP_WORDS } from '../content/lint-words';

export type ClueRule = 'empty' | 'tooManyWords' | 'tooLong' | 'number' | 'intensity' | 'position' | 'pole';
export interface ClueIssue { rule: ClueRule; hard: boolean; hint: string }

const HINTS: Record<ClueRule, string> = {
  empty: '',
  tooManyWords: 'Five words at most.',
  tooLong: 'A little shorter.',
  number: 'Numbers give the game away. Name a thing instead?',
  intensity: "Words like 'very' do the pointing for you. Let the thing itself do it.",
  position: 'That describes the line, not a thing on it.',
  pole: 'That borrows from the ends of the line. Try an example instead.',
};
const HARD: ReadonlySet<ClueRule> = new Set<ClueRule>(['empty', 'tooManyWords', 'tooLong']);
const POLE_MIN = 4;

export const cleanClue = (raw: string): string => raw.trim().replace(/\s+/gu, ' ');

/** A hyphenated word is one word, and so is an emoji. */
export function countWords(raw: string): number {
  const clean = cleanClue(raw);
  return clean === '' ? 0 : clean.split(' ').length;
}

const wordsOf = (text: string): string[] => text.toLowerCase().replace(/[\u2018\u2019]/g, "'").split(/[^\p{L}\p{N}']+/u)
  .map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean);

/** Hard issues first. `lintClue(…)[0]` is the one to show. */
export function lintClue(raw: string, left: string, right: string): ClueIssue[] {
  const clue = cleanClue(raw);
  const found: ClueRule[] = [];
  const words = wordsOf(clue);
  const ends = new Set([...wordsOf(left), ...wordsOf(right)].filter((w) => w.length >= POLE_MIN && !STOP_WORDS.has(w)));
  if (clue === '') found.push('empty');
  if (countWords(clue) > CLUE_MAX_WORDS) found.push('tooManyWords');
  if (Array.from(clue).length > CLUE_MAX_CHARS) found.push('tooLong');
  if (/[\p{Nd}%]/u.test(clue) || words.some((w) => NUMBER_WORDS.has(w))) found.push('number');
  if (words.some((w, i) => INTENSITY_WORDS.has(w) || (i > 0 && INTENSITY_WORDS.has(`${words[i - 1]} ${w}`)))) found.push('intensity');
  if (words.some((w) => POSITION_WORDS.has(w))) found.push('position');
  if (words.some((w) => ends.has(w))) found.push('pole');
  return found.map((rule) => ({ rule, hard: HARD.has(rule), hint: HINTS[rule] }));
}

/** The one issue a writer sees: the first hard one, else the first soft one. */
export function clueIssue(raw: string, left: string, right: string): ClueIssue | undefined {
  return lintClue(raw, left, right)[0];
}

// Playing a cipher (spec 4.4): locks, assignments, what to look at next, undo and word ideas. Pure.
import { letterPattern } from '@/kits/word-kit';
import type { Dictionary } from '@/kits/word-kit';
import { cipherConflicts, isCipherSolved } from '@/kits/word-puzzle-kit';
import type { CipherPuzzle } from '@/kits/word-puzzle-kit';
import { ALPHABET, lettersByCount } from './rules';

/** cipher letter -> plain letter */
export type Guess = Readonly<Record<string, string>>;
/** A change to the map; null clears an entry. The shape a merge patch wants. */
export type MapPatch = Record<string, string | null>;

const isLetter = (ch: string): boolean => /^[a-z]$/.test(ch);

/** The working guess: my map under the locks. A lock also evicts any other letter standing for the same plain one. */
export function workingGuess(map: Guess, locked: Guess): Record<string, string> {
  const taken = new Set(Object.values(locked));
  const guess: Record<string, string> = {};
  for (const [c, p] of Object.entries(map)) if (locked[c] === undefined && !taken.has(p)) guess[c] = p;
  return { ...guess, ...locked };
}

/** Cipher letters in the text in the order they are first read. */
export const cipherLetters = (cipherText: string): string[] => [...new Set(cipherText.toLowerCase().replace(/[^a-z]/g, ''))];

/** For the strip: most frequent first. */
export const lettersByFrequency = (cipherText: string): { letter: string; count: number }[] =>
  lettersByCount(cipherText.toLowerCase().replace(/[^a-z]/g, ''));

/** The next letter without a guess after `from`, in reading order, wrapping. `from` itself when nothing is left. */
export function nextUnsolved(cipherText: string, guess: Guess, from: string | null): string | null {
  const order = cipherLetters(cipherText);
  const start = from === null ? -1 : order.indexOf(from);
  for (let i = 1; i <= order.length; i++) {
    const c = order[(start + i) % order.length];
    if (!guess[c]) return c;
  }
  return from ?? order[0] ?? null;
}

export interface CipherBoard {
  guess: Record<string, string>;
  conflicts: Set<string>;
  /** letters of the text with a guess / all letters */
  fill: number;
  full: boolean;
  solved: boolean;
}

export function cipherBoard(puzzle: CipherPuzzle, map: Guess, locked: Guess): CipherBoard {
  const guess = workingGuess(map, locked);
  const counts = lettersByFrequency(puzzle.cipherText);
  const all = counts.reduce((n, l) => n + l.count, 0);
  const filled = counts.reduce((n, l) => n + (guess[l.letter] ? l.count : 0), 0);
  // Guesses for cipher letters that never occur cannot conflict with anything on the paper.
  const used = Object.fromEntries(counts.flatMap(({ letter }) => (guess[letter] ? [[letter, guess[letter]]] : [])));
  const full = filled === all;
  return {
    guess, conflicts: new Set(cipherConflicts(used)), fill: all === 0 ? 1 : filled / all, full,
    solved: full && isCipherSolved(puzzle, guess),
  };
}

// ---- undo -------------------------------------------------------------------------------------------------------

export const UNDO_MAX = 50;

/** The patch that puts `map` back to what it was before `patch`. */
export const inverse = (map: Guess, patch: MapPatch): MapPatch =>
  Object.fromEntries(Object.keys(patch).map((c) => [c, map[c] ?? null]));

export const pushUndo = (stack: readonly MapPatch[], patch: MapPatch): MapPatch[] => [...stack, patch].slice(-UNDO_MAX);

export function applyPatch(map: Guess, patch: MapPatch): Record<string, string> {
  const next: Record<string, string> = { ...map };
  for (const [c, p] of Object.entries(patch)) {
    if (p === null) delete next[c];
    else next[c] = p;
  }
  return next;
}

// ---- word ideas -------------------------------------------------------------------------------------------------

/** The word around a tapped cell: its cipher letters, or null when ideas cannot help with it. */
export function ideaWord(cipherWord: string): string | null {
  const word = cipherWord.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
  return /^[a-z]{3,8}$/.test(word) ? word : null;
}

/** The small words most sentences are built from. They come first among the ideas: only six are shown. */
const SMALL_WORDS = (
  'the and you for not but are was all can her his our out one had has how its who did now get see too any may '
  + 'that with have this from they will what your when there their which about would could should were been them then than some just '
  + 'like into over only here more time know want said each where after before because again always never still every other think'
).split(' ');
const SMALL_RANK = new Map(SMALL_WORDS.map((w, i) => [w, i]));
const rank = (w: string): number => SMALL_RANK.get(w) ?? SMALL_WORDS.length;

/**
 * Everyday words that fit the pattern of `word` and agree with every guess so far.
 * From the kit's `familiar` tier: `common` has neither three-letter words nor "with" and "have", where a cipher begins.
 */
export function wordIdeas(dict: Pick<Dictionary, 'byPattern'>, word: string, guess: Guess): string[] {
  const takenBy = new Map(Object.entries(guess).map(([c, p]) => [p, c]));
  return dict.byPattern(letterPattern(word), 'familiar').filter((candidate) =>
    [...candidate].every((p, i) => {
      const c = word[i];
      if (p === c) return false; // no letter stands for itself
      if (guess[c]) return guess[c] === p;
      const other = takenBy.get(p);
      return other === undefined || other === c;
    })).sort((a, b) => rank(a) - rank(b));
}

/** Every letter of an idea as one change, leaving out what is already so. */
export function ideaPatch(word: string, idea: string, guess: Guess): MapPatch {
  const patch: MapPatch = {};
  [...word].forEach((c, i) => {
    if (guess[c] !== idea[i]) patch[c] = idea[i];
  });
  return patch;
}

// ---- what is really so ------------------------------------------------------------------------------------------

/** key[i] stands for the i-th plain letter. cipher letter -> plain letter, for the letters in the text. */
export function solution(cipherText: string, key: string): Record<string, string> {
  return Object.fromEntries(cipherLetters(cipherText).map((c) => [c, ALPHABET[key.indexOf(c)]]));
}

/** Plain letters that are not settled correctly yet, most frequent first, with the cipher letter each belongs to. */
export function hiddenPairs(cipherText: string, key: string, guess: Guess): { p: string; c: string; count: number }[] {
  const truth = solution(cipherText, key);
  return lettersByFrequency(cipherText)
    .filter(({ letter }) => guess[letter] !== truth[letter])
    .map(({ letter, count }) => ({ c: letter, p: truth[letter], count }))
    .sort((a, b) => b.count - a.count || (a.p < b.p ? -1 : 1));
}

/** Read a stored map defensively: single lowercase letters only. */
export function cleanMap(map: unknown): Record<string, string> {
  if (typeof map !== 'object' || map === null) return {};
  return Object.fromEntries(Object.entries(map).filter((e): e is [string, string] => isLetter(e[0]) && typeof e[1] === 'string' && isLetter(e[1])));
}

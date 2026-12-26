// Judging a guess word by word (spec 4.4). Pure. The kit's whole-string tolerance would let one word stand in for
// another, so its two helpers are applied to single words here.
import { closeEnough, normalizeGuess } from '@/kits/party-play-kit';
import type { ShapeWord } from './types';

const LITTLE: ReadonlySet<string> = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for', 'and', 'or', 'with',
  'by', 'from', 'my', 'your', 'our', 'it', 'is']);
const WORD = /[\p{L}\p{N}\p{M}]+(?:['’][\p{L}\p{N}\p{M}]+)*/gu;

const rawWords = (t: string): string[] => (t.match(WORD) ?? []).filter((w) => normalizeGuess(w) !== '');
export const words = (t: string): string[] => rawWords(t).map(normalizeGuess);
const isLittle = (w: string): boolean => LITTLE.has(w);

/** The words that count: without the little ones, unless there is nothing else. */
export function content(t: string): string[] {
  const all = words(t);
  const big = all.filter((w) => !isLittle(w));
  return big.length ? big : all;
}
export const squash = (t: string): string => normalizeGuess(t).replaceAll(' ', '');

export function stem(word: string): string {
  let w = word;
  if (w.length >= 6 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length >= 5 && w.endsWith('ed') && !w.endsWith('eed')) w = w.slice(0, -2);
  else if (w.length >= 5 && w.endsWith('es')) w = w.slice(0, -2);
  else if (w.length >= 4 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (/([^aeiou\d])\1$/u.test(w)) w = w.slice(0, -1);
  if (w.length >= 4 && w.endsWith('e')) w = w.slice(0, -1);
  if (w.endsWith('y')) w = `${w.slice(0, -1)}i`;
  return w;
}
export const same = (guessed: string, wanted: string): boolean =>
  closeEnough(guessed, wanted) || stem(guessed) === stem(wanted);

function hitOne(guess: string, cand: string): boolean {
  const g = squash(guess);
  if (!g) return false;
  const G = content(guess);
  const C = content(cand);
  if (g === squash(cand) || G.join('') === C.join('')) return true;
  if (!C.length || G.length > C.length + (C.length > 1 ? 1 : 0)) return false;
  const used = new Set<number>();
  return C.every((c) => {
    const at = G.findIndex((w, i) => !used.has(i) && same(w, c));
    if (at < 0) return false;
    used.add(at);
    return true;
  });
}
export const hit = (guess: string, answer: string, alts: readonly string[] = []): boolean =>
  [answer, ...alts].some((cand) => hitOne(guess, cand));

export interface BoardWord { text: string; hidden: boolean; found: boolean }
export interface Board { words: BoardWord[]; full: boolean }

/** The words of one guess that may find something; a guess is a phrase, not a list. */
function counted(guess: string, hidden: number): string[] {
  const G = content(guess);
  if (hidden === 1 && G.length > 1) return [];
  return G.slice(0, hidden + 1);
}

/** The phrase with the words that the guesses so far have found. */
export function board(answer: string, guesses: readonly string[]): Board {
  const raw = rawWords(answer);
  const allLittle = raw.every((w) => isLittle(normalizeGuess(w)));
  const hiddenOf = (w: string): boolean => allLittle || !isLittle(normalizeGuess(w));
  const count = raw.filter(hiddenOf).length;
  const said = guesses.flatMap((g) => counted(g, count));
  const list = raw.map((w) => {
    const hidden = hiddenOf(w);
    return { text: w, hidden, found: hidden && said.some((g) => same(g, normalizeGuess(w))) };
  });
  return { words: list, full: count > 0 && list.every((w) => !w.hidden || w.found) };
}

/** Which words of this one guess are in the phrase, as they were typed. */
export function warmWords(answer: string, guess: string): string[] {
  const wanted = board(answer, []).words.filter((w) => w.hidden).map((w) => normalizeGuess(w.text));
  const count = counted(guess, wanted.length);
  return rawWords(guess).filter((w) => count.includes(normalizeGuess(w)) && wanted.some((c) => same(normalizeGuess(w), c)));
}

/** Little words are printed, the others are counted in letters and digits. */
export const shapeOf = (answer: string): ShapeWord[] => board(answer, []).words.map((w) => (w.hidden
  ? { n: (w.text.normalize('NFC').match(/[\p{L}\p{N}]/gu) ?? []).length }
  : { w: w.text }));

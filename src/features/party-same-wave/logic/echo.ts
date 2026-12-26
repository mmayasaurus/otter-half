// Words that count as the same word (spec 4.5). Pure.
import { normalizeGuess } from '@/kits/party-play-kit';
import { ECHO_WORD_MAX, ECHO_WORD_TOKENS, NEAR_MIN_LENGTH } from '../config';
import type { EchoPair } from './types';

export const cleanWord = (raw: string): string => raw.trim().replace(/\s+/gu, ' ');

export function echoKey(raw: string): string {
  const k = normalizeGuess(raw).replace(/[^a-z0-9]/g, '');
  if (k === '') return cleanWord(raw).toLowerCase(); // an emoji, or a script this folding knows nothing about
  if (k.length <= 3) return k;
  if (k.endsWith('ies') && k.length > 4) return `${k.slice(0, -3)}y`;
  if (/(?:ss|sh|ch|x|z)es$/.test(k)) return k.slice(0, -2);
  if (k.endsWith('s') && !/(?:ss|us|is)$/.test(k)) return k.slice(0, -1);
  return k;
}

/** Exactly one typo: a letter too many, one too few, one swapped for another, or two neighbours the other way round. */
function oneTypoApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (b.length > a.length) return b.slice(i + 1) === a.slice(i);
  return a.slice(i + 1) === b.slice(i + 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** Both arguments are echo keys. */
export function nearSpelling(a: string, b: string): boolean {
  return a.length >= NEAR_MIN_LENGTH && b.length >= NEAR_MIN_LENGTH && a[0] === b[0] && oneTypoApart(a, b);
}

export type WordIssue = 'tooLong' | 'seed' | 'repeat';
export const WORD_HINTS: Record<WordIssue, string> = {
  tooLong: 'Shorter. One thing.',
  seed: "That's the seed itself. What does it bring to mind?",
  repeat: "You've already got that one.",
};

/** Undefined for a good word, and for an empty field: that is simply no word. */
export function checkWord(raw: string, seedWord: string, others: readonly string[]): WordIssue | undefined {
  const word = cleanWord(raw);
  if (word === '') return undefined;
  if (Array.from(word).length > ECHO_WORD_MAX || word.split(' ').length > ECHO_WORD_TOKENS) return 'tooLong';
  const key = echoKey(word);
  if (key === echoKey(seedWord)) return 'seed';
  return others.some((o) => cleanWord(o) !== '' && echoKey(o) === key) ? 'repeat' : undefined;
}

/** x and y as typed. Exact echoes first, then near spellings; no word is used twice. */
export function matchSeed(x: readonly string[], y: readonly string[]): EchoPair[] {
  const xs = x.map(echoKey);
  const ys = y.map(echoKey);
  const out: EchoPair[] = [];
  const rounds: [boolean, (a: string, b: string) => boolean][] = [[false, (a, b) => a === b], [true, nearSpelling]];
  for (const [near, same] of rounds) {
    xs.forEach((a, i) => {
      if (out.some((p) => p[0] === i)) return;
      const j = ys.findIndex((b, k) => !out.some((p) => p[1] === k) && same(a, b));
      if (j >= 0) out.push([i, j, near]);
    });
  }
  return out;
}

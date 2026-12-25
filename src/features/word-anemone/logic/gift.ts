// "A ring made for you": the secret's shape, and asking a sealed word for its first letters. Pure.
import { normalizeWord, sealedLetterAt } from '@/kits/word-kit';
import type { SealedWord, Word } from '../types';

export type SecretShape =
  | { ok: true; word: Word; distinct: 7 }
  | { ok: false; word: Word | null; distinct: number; reason: 'empty' | 'not-letters' | 'few' | 'many' | 'too-long' };

/** Any word or name of 7 to 15 letters with exactly seven different ones. It need not be in the dictionary. */
export function secretShape(raw: string): SecretShape {
  if (raw.trim() === '') return { ok: false, word: null, distinct: 0, reason: 'empty' };
  const word = normalizeWord(raw);
  if (word === null) return { ok: false, word: null, distinct: 0, reason: 'not-letters' };
  const distinct = new Set(word).size;
  if (word.length > 15) return { ok: false, word, distinct, reason: 'too-long' };
  if (distinct < 7) return { ok: false, word, distinct, reason: 'few' };
  if (distinct > 7) return { ok: false, word, distinct, reason: 'many' };
  return { ok: true, word, distinct: 7 };
}

/** The first `count` letters of a sealed word, found by trying the ring's own letters. */
export function probeLetters(sealed: SealedWord, letters: string, count: number): string {
  let out = '';
  for (let i = 0; i < Math.min(count, sealed.n); i++) {
    const hit = [...letters].find((ch) => sealedLetterAt(sealed, i, ch));
    if (!hit) break;
    out += hit;
  }
  return out;
}

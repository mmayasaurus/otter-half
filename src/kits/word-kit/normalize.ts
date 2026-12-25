import type { Word } from './types';

const COMBINING = /[\u0300-\u036f]/g;
const WORD = /^[a-z]{1,32}$/;

function stripMarks(text: string): string {
  return text.normalize('NFD').replace(COMBINING, '');
}

/** ' Café ' → 'cafe'. Null when anything but letters remains (spaces, hyphens, apostrophes, digits …). */
export function normalizeWord(raw: string): Word | null {
  const word = stripMarks(raw.trim()).toLowerCase();
  return WORD.test(word) ? word : null;
}

export function isLetter(ch: string): boolean {
  return ch.length === 1 && ch >= 'a' && ch <= 'z';
}

/** Lowercase a-z only; everything else is dropped. Used for rule strings and racks. */
export function lettersOf(text: string): string {
  return text.toLowerCase().replace(/[^a-z]/g, '');
}

/**
 * Splits a phrase into its visible shape ('_' for every letter, everything else kept) and its letters.
 * 'Meet me, 7pm!' → { shape: '____ __, 7__!', letters: 'meetmepm' }
 */
export function normalizePhrase(text: string): { shape: string; letters: string } {
  // NFC puts scripts that decompose without combining marks (Hangul, voiced kana) back together.
  const clean = stripMarks(text).normalize('NFC').toLowerCase().replace(/_/g, '-').replace(/\s+/g, ' ').trim();
  let shape = '';
  let letters = '';
  for (const ch of clean) {
    if (isLetter(ch)) {
      shape += '_';
      letters += ch;
    } else {
      shape += ch;
    }
  }
  return { shape, letters };
}

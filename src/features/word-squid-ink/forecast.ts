// How hard a note will be, told only to the writer (spec 4.6). Pure.
import { normalizePhrase } from '@/kits/word-kit';
import { cipherGate } from '@/kits/word-puzzle-kit';
import { headStart } from './seal';
import type { SealKind } from './types';

const ORDER = 'etaoinshrdlucmfwypgbvkjxqz';
/** By then a person is reading words, not guessing letters. */
const READABLE = 0.7;

/** Marks a patient guesser collects, playing letters in a fixed order. */
export function tideForecast(letters: string, known: readonly string[]): number {
  const open = new Set(known);
  let marks = 0;
  for (const ch of ORDER) {
    const showing = [...letters].filter((l) => open.has(l)).length;
    if (showing / letters.length >= READABLE) break;
    if (open.has(ch)) continue;
    if (letters.includes(ch)) open.add(ch);
    else marks += 1;
  }
  return marks;
}

export function cipherEase(text: string, starters: number): number {
  const { letters, shortWords } = cipherGate(text);
  return (Math.min(letters, 160) / 160) * 4 + (Math.min(shortWords, 10) / 10) * 3 + starters;
}

export type Forecast = 'gentle' | 'fair' | 'choppy' | 'fancied' | 'knotty';

export function forecast(text: string, seal: SealKind, starters: number): Forecast {
  if (seal === 'cipher') {
    const ease = cipherEase(text, starters);
    return ease >= 6 ? 'gentle' : ease >= 4.5 ? 'fair' : 'knotty';
  }
  const marks = tideForecast(normalizePhrase(text).letters, headStart(text, starters));
  return marks <= 1 ? 'gentle' : marks <= 4 ? 'fair' : marks <= 6 ? 'choppy' : 'fancied';
}

import type { Dictionary, Word } from '@/kits/word-kit';
import { openStream, type Stream } from './stream';
import type { Rng } from './types';

const GOOD_TRIES = 60;
const PLAIN_TRIES = 60;

function hidesDeniedWord(dict: Dictionary, text: string): boolean {
  for (let from = 0; from + 4 <= text.length; from++) {
    for (let to = from + 4; to <= text.length; to++) if (dict.isDenied(text.slice(from, to))) return true;
  }
  return false;
}

/** The shared tangle rules (spec 4.6): `letters` rearranged so that they spell nothing. */
export function tangle(dict: Dictionary, word: Word, stream: Stream): string {
  const n = word.length;
  const letters = [...word];
  const allowed = (text: string) => text !== word && !dict.inBase(text) && !hidesDeniedWord(dict, text);
  const wellMixed = (text: string) => {
    let moved = 0;
    for (let i = 0; i < n; i++) if (text[i] !== word[i]) moved++;
    return text[0] !== word[0] && moved >= Math.ceil(n / 2);
  };
  for (let i = 0; i < GOOD_TRIES; i++) {
    const text = stream.shuffle(letters.slice()).join('');
    if (wellMixed(text) && allowed(text)) return text;
  }
  for (let i = 0; i < PLAIN_TRIES; i++) {
    const text = stream.shuffle(letters.slice()).join('');
    if (allowed(text)) return text;
  }
  for (let by = 1; by < n; by++) {
    const text = word.slice(by) + word.slice(0, by);
    if (allowed(text)) return text;
  }
  const reversed = letters.slice().reverse().join('');
  if (allowed(reversed)) return reversed;
  return word.slice(1) + word[0];
}

/**
 * The same letters in an order that is not a word and hides nothing rude. Several words can share a tangle:
 * accept any `dict.anagrams(tangle)` word as correct, not only the one it was made from.
 */
export function scramble(dict: Dictionary, word: Word, rng: Rng): string {
  if (!/^[a-z]{3,}$/.test(word)) throw new RangeError('scramble: needs a lowercase word of 3 or more letters');
  return tangle(dict, word, openStream(rng));
}

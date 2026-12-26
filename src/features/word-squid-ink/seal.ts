// Building a sealed note and getting its words back (spec 4.2 and 4.4). Pure, given a salt and a random source.
import { normalizePhrase, sealPhrase, unsealPhrase } from '@/kits/word-kit';
import { applyCipherGuess, encipher, invertKey, makeCipherPuzzle, pickStarters } from '@/kits/word-puzzle-kit';
import type { Rng } from '@/kits/word-puzzle-kit';
import { HEAD_START_MAX, KEEP_HIDDEN, lettersByCount, starterRange } from './rules';
import type { CipherPub, InkPubBase, InkSecret, TidePub } from './types';

const fold = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** The letters shown from the start: the most frequent ones, but always leaving some to find. */
export function headStart(text: string, count: number): string[] {
  const ranked = lettersByCount(normalizePhrase(text).letters);
  const room = Math.max(0, ranked.length - KEEP_HIDDEN);
  return ranked.slice(0, Math.max(0, Math.min(count, HEAD_START_MAX, room))).map((l) => l.letter);
}

/** Which letters (0-based, letters only) are capitals. Empty when the count does not line up. */
export function capsOf(text: string): number[] {
  const letters = fold(text).replace(/[^A-Za-z]/g, '');
  if (letters.length !== normalizePhrase(text).letters.length) return [];
  return [...letters].flatMap((ch, i) => (ch >= 'A' && ch <= 'Z' ? [i] : []));
}

/** Put the capitals back into a lowercase text. */
export function withCaps(text: string, caps: readonly number[]): string {
  const upper = new Set(caps);
  let k = -1;
  return text.replace(/[a-z]/g, (ch) => (upper.has((k += 1)) ? ch.toUpperCase() : ch));
}

type Extras = Pick<InkPubBase, 'hint' | 'swap'>;

export function buildTide(text: string, start: number, salt: string, extras: Extras = {}): { pub: TidePub; secret: InkSecret } {
  const sealed = sealPhrase(text, salt);
  const caps = capsOf(text);
  // sealPhrase has just been given the text, so the finished form can be worked out here without unsealing.
  const rebuilt = withCaps(fillShape(sealed.shape, normalizePhrase(text).letters), caps);
  return {
    pub: {
      v: 1, seal: 'tide', letters: sealed.slots.length, sealed, shown: headStart(text, start), caps, ...extras,
      ...(rebuilt === text ? {} : { accents: true as const }),
    },
    secret: { text },
  };
}

function fillShape(shape: string, letters: string): string {
  let k = 0;
  return shape.replace(/_/g, () => letters[k++]);
}

/** `rng` must be freshly seeded and its seed thrown away: it would give away the key. */
export function buildCipher(text: string, starters: number, rng: Rng, extras: Extras = {}): { pub: CipherPub; secret: InkSecret } {
  const { puzzle, key } = makeCipherPuzzle(text, rng);
  const { min, max } = starterRange(text, 'cipher');
  const count = Math.min(max, Math.max(min, starters));
  if (count !== min) puzzle.starters = pickStarters(text, key, count);
  const plain = encipher(puzzle.cipherText, invertKey(key));
  return {
    pub: {
      v: 1, seal: 'cipher', letters: normalizePhrase(text).letters.length, puzzle, ...extras,
      ...(plain === text ? {} : { accents: true as const }),
    },
    secret: { text, key },
  };
}

/** The finished note from what the solver's phone holds. Call it only once the note is solved. */
export const rebuildTide = (pub: Pick<TidePub, 'sealed' | 'caps'>): string => withCaps(unsealPhrase(pub.sealed), pub.caps);
export const rebuildCipher = (pub: Pick<CipherPub, 'puzzle'>, guess: Readonly<Record<string, string>>): string =>
  applyCipherGuess(pub.puzzle.cipherText, guess);

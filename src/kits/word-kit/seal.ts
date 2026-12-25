// Sealed words and phrases: the solver's phone can compute marks and letter positions while the synced
// document holds no readable secret. Casual secrecy between two people who trust each other. Anyone
// determined can recover the secret (26 trials per position), and that is accepted.
import { hashSeed } from './hash';
import { scoreGuess } from './marks';
import { isLetter, normalizePhrase } from './normalize';
import { SealError } from './types';
import type { Mark, SealedPhrase, SealedWord, Word } from './types';

const MAX_SHAPE = 400;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

// The letter is the last byte hashed and FNV's final multiply is a bijection, so the 26 letters always give
// 26 different values for one salt and position.
const slot = (salt: string, k: number, letter: string): number => hashSeed('wk-seal-1', salt, String(k), letter);
const phraseCheck = (salt: string, letters: string): number => hashSeed('wk-seal-1c', salt, letters);

function assertSalt(salt: string): void {
  if (typeof salt !== 'string' || salt === '' || salt.includes('|')) {
    throw new SealError('invalid', 'The salt must be a non-empty string without "|"');
  }
}

const decoded = new WeakMap<object, string>();

function lettersBehind(sealed: SealedWord | SealedPhrase, expected: number): string {
  const known = decoded.get(sealed);
  if (known !== undefined) return known;
  if (sealed.v !== 1 || typeof sealed.salt !== 'string' || !Array.isArray(sealed.slots) || sealed.slots.length !== expected) {
    throw new SealError('malformed');
  }
  let letters = '';
  sealed.slots.forEach((value, k) => {
    const letter = [...ALPHABET].find((ch) => slot(sealed.salt, k, ch) === value);
    if (letter === undefined) throw new SealError('malformed');
    letters += letter;
  });
  decoded.set(sealed, letters);
  return letters;
}

/** `salt` is any non-empty string without '|', normally newId(). */
export function sealWord(word: Word, salt: string): SealedWord {
  if (!/^[a-z]{1,32}$/.test(word)) throw new SealError('invalid', 'A sealed word is 1 to 32 letters a-z');
  assertSalt(salt);
  return { v: 1, n: word.length, salt, slots: [...word].map((ch, k) => slot(salt, k, ch)) };
}

/** Reads the secret. Call it only at reveal time. */
export function unsealWord(sealed: SealedWord): Word {
  return lettersBehind(sealed, sealed.n);
}

/** Equals scoreGuess(secret, guess). Throws RangeError when the lengths differ. */
export function scoreSealed(sealed: SealedWord, guess: Word): Mark[] {
  return scoreGuess(lettersBehind(sealed, sealed.n), guess);
}

export function matchesSealed(sealed: SealedWord, candidate: Word): boolean {
  return candidate.length === sealed.n && [...candidate].every((ch, k) => sealedLetterAt(sealed, k, ch));
}

/** Is the letter at this 0-based position this one? For hint gifts. */
export function sealedLetterAt(sealed: SealedWord, index: number, letter: string): boolean {
  const ch = letter.toLowerCase();
  return isLetter(ch) && index >= 0 && index < sealed.slots.length && sealed.slots[index] === slot(sealed.salt, index, ch);
}

/** Letters are hidden; spaces, digits and punctuation stay visible in `shape`. */
export function sealPhrase(text: string, salt: string): SealedPhrase {
  assertSalt(salt);
  const { shape, letters } = normalizePhrase(text);
  if (letters === '') throw new SealError('empty', 'A sealed phrase needs at least one letter');
  if (shape.length > MAX_SHAPE) throw new SealError('too-long', `A sealed phrase is at most ${MAX_SHAPE} characters`);
  return { v: 1, shape, salt, slots: [...letters].map((ch, k) => slot(salt, k, ch)), check: phraseCheck(salt, letters) };
}

function blanksIn(shape: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < shape.length; i++) if (shape[i] === '_') out.push(i);
  return out;
}

/** Indexes into `sealed.shape` where this letter hides. Empty: the letter does not occur. */
export function positionsIn(sealed: SealedPhrase, letter: string): number[] {
  const ch = letter.toLowerCase();
  if (!isLetter(ch)) return [];
  return blanksIn(sealed.shape).filter((_, k) => sealed.slots[k] === slot(sealed.salt, k, ch));
}

/** The shape with every occurrence of these letters filled in. */
export function revealLetters(sealed: SealedPhrase, letters: Iterable<string>): string {
  const shape = sealed.shape.split('');
  for (const letter of new Set(letters)) for (const at of positionsIn(sealed, letter)) shape[at] = letter.toLowerCase();
  return shape.join('');
}

/** Ignores differences in spacing, case, accents and punctuation. */
export function matchesPhrase(sealed: SealedPhrase, candidateText: string): boolean {
  const { letters } = normalizePhrase(candidateText);
  return (
    letters.length === sealed.slots.length &&
    phraseCheck(sealed.salt, letters) === sealed.check &&
    [...letters].every((ch, k) => sealed.slots[k] === slot(sealed.salt, k, ch))
  );
}

/** Reads the whole phrase (lowercase). Call it only at reveal time. */
export function unsealPhrase(sealed: SealedPhrase): string {
  const blanks = blanksIn(sealed.shape);
  const letters = lettersBehind(sealed, blanks.length);
  if (phraseCheck(sealed.salt, letters) !== sealed.check) throw new SealError('malformed');
  const shape = sealed.shape.split('');
  blanks.forEach((at, k) => (shape[at] = letters[k]));
  return shape.join('');
}

// Letter-swap ciphers. Casual secrecy between two people, not cryptography: the solver's phone gets the
// cipher text and a digest, never the plaintext or the key.
import { byCode, fnv1a, openStream, type Stream } from './stream';
import type { CipherGate, CipherPuzzle, Rng } from './types';
import { GEN_VERSION } from './version';

const A = 97;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

/** Latin letters that are not a plain letter plus an accent, so Unicode does not take them apart. */
const SPELLED_OUT: Readonly<Record<string, string>> = {
  ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ħ: 'h', ŧ: 't', ı: 'i',
};
const SPECIAL = new RegExp(`[${Object.keys(SPELLED_OUT).join('')}]`, 'giu');

/** Latin letters down to plain a to z (é to e, ß to ss, Ø to O); everything else kept. */
export function foldAccents(text: string): string {
  return text
    .normalize('NFD')
    .replace(/([a-zßæœøłđðþħŧı])[\u0300-\u036f]+/giu, '$1')
    .replace(SPECIAL, (ch, at: number, whole: string) => {
      const lower = ch.toLowerCase();
      const plain = SPELLED_OUT[lower];
      if (ch === lower) return plain;
      // "Æther" is Aether, "ÆTHER" is AETHER.
      const shout = plain.length === 1 || /\p{Lu}/u.test(`${whole[at - 1] ?? ''}${whole[at + 1] ?? ''}`);
      return shout ? plain.toUpperCase() : plain[0].toUpperCase() + plain.slice(1);
    })
    .normalize('NFC');
}
const lettersIn = (text: string): string => foldAccents(text).toLowerCase().replace(/[^a-z]/g, '');

function keyFrom(stream: Stream): string {
  const letters = [...ALPHABET];
  for (let i = 25; i >= 1; i--) {
    const j = stream.below(i); // strictly lower: one single cycle, so no letter stands for itself
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters.join('');
}

/** 26 letters; `key[i]` stands for the i-th letter of the alphabet. No letter ever stands for itself. */
export function makeCipherKey(rng: Rng): string {
  return keyFrom(openStream(rng));
}

function checkKey(key: string): void {
  if (key.length !== 26 || [...key].sort(byCode).join('') !== ALPHABET) {
    throw new RangeError('cipher key must hold each letter a to z once');
  }
}

/** The key that undoes `key`: `encipher(encipher(text, key), invertKey(key))` is the folded text. */
export function invertKey(key: string): string {
  checkKey(key);
  const plain = new Array<string>(26);
  for (let i = 0; i < 26; i++) plain[key.charCodeAt(i) - A] = ALPHABET[i];
  return plain.join('');
}

/** Swaps a letter through `map`, keeping its case. */
function swapLetters(text: string, map: (lower: string) => string): string {
  return text.replace(/[a-zA-Z]/g, (ch) => {
    const lower = ch.toLowerCase();
    const out = map(lower);
    return ch === lower ? out : out.toUpperCase();
  });
}

/** Case kept, accents folded, everything that is not a letter left alone. */
export function encipher(text: string, key: string): string {
  checkKey(key);
  return swapLetters(foldAccents(text), (ch) => key[ch.charCodeAt(0) - A]);
}

/** Is this text a fair cipher, or how many letters should be given away to make it one? */
export function cipherGate(text: string): CipherGate {
  const folded = foldAccents(text);
  const plain = lettersIn(text);
  const letters = plain.length;
  const distinct = new Set(plain).size;
  const shortWords = (folded.match(/[a-zA-Z'’]+/g) ?? [])
    .map((w) => w.replace(/['’]/g, '').length)
    .filter((n) => n >= 1 && n <= 3).length;
  const ok = letters >= 60 && distinct >= 12 && shortWords >= 2;
  const wanted = Math.max(1, Math.ceil((80 - letters) / 15));
  const starters = ok ? 0 : Math.max(0, Math.min(wanted, 5, distinct - 4));
  const unhidden = folded.match(/(?![a-zA-Z])\p{L}/gu)?.length ?? 0;
  return { ok, sendable: letters >= 12 && distinct >= 6, letters, distinct, shortWords, starters, unhidden };
}

/** The most frequent letters of the text, given away as cipher letter -> plain letter. */
export function pickStarters(text: string, key: string, count: number): Record<string, string> {
  checkKey(key);
  const counts = new Map<string, number>();
  for (const ch of lettersIn(text)) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  const starters: Record<string, string> = {};
  [...counts]
    .sort(([a, x], [b, y]) => y - x || byCode(a, b))
    .slice(0, Math.max(0, count))
    .forEach(([plain]) => { starters[key[plain.charCodeAt(0) - A]] = plain; });
  return starters;
}

/** 32-bit fingerprint over the letters only, so spacing, case and punctuation never matter. */
export function cipherDigest(plainText: string): number {
  return fnv1a(lettersIn(plainText));
}

/**
 * Everything both sides need. Share `puzzle`; keep `key` and the text in the author's private document. A
 * puzzle comes back even when `gate.sendable` is false: the caller decides.
 */
export function makeCipherPuzzle(text: string, rng: Rng): { puzzle: CipherPuzzle; key: string; gate: CipherGate } {
  const key = makeCipherKey(rng);
  const gate = cipherGate(text);
  return {
    key,
    gate,
    puzzle: {
      gen: GEN_VERSION,
      cipherText: encipher(text, key),
      digest: cipherDigest(text),
      starters: pickStarters(text, key, gate.starters),
    },
  };
}

/** The half-developed note: guessed letters filled in (case kept), `_` where nothing is guessed yet. */
export function applyCipherGuess(cipherText: string, guess: Readonly<Record<string, string>>): string {
  return swapLetters(cipherText, (ch) => (guess[ch] || '_').toLowerCase());
}

/** Plain letters the guess uses for more than one cipher letter, a to z. */
export function cipherConflicts(guess: Readonly<Record<string, string>>): string[] {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const ch of ALPHABET) {
    const plain = guess[ch]?.toLowerCase();
    if (!plain) continue;
    if (seen.has(plain)) twice.add(plain);
    seen.add(plain);
  }
  return [...twice].sort(byCode);
}

/** Checked against the digest, so the solver's phone never needs the plaintext. Include the starters in `guess`. */
export function isCipherSolved(puzzle: CipherPuzzle, guess: Readonly<Record<string, string>>): boolean {
  const used = new Set(puzzle.cipherText.toLowerCase().replace(/[^a-z]/g, ''));
  for (const ch of used) if (!/^[a-z]$/i.test(guess[ch] ?? '')) return false;
  if (cipherConflicts(guess).length > 0) return false;
  return cipherDigest(applyCipherGuess(puzzle.cipherText, guess)) === puzzle.digest;
}

// Ring maths and the quality gates (spec 4.4), shared by the runtime and by scripts/build-rings.mjs.
// Plain node imports this file directly, so: NO imports, and only type syntax that can be erased.

/** Where words come from: the runtime dictionary or the build script's text files. */
export interface RingWords {
  /** Base words whose set of distinct letters is exactly `mask`. */
  withMask(mask: number): readonly string[];
  /** The app expects a player to find it. */
  isRequired(word: string): boolean;
  /** The app may choose it as an answer. */
  isAnswer(word: string): boolean;
  isDenied(word: string): boolean;
}
export interface RingFit { word: string; mask: number }
export interface RingCount {
  required: string[];
  bonus: string[];
  /** Required and bonus words that use all seven letters. */
  blooms: string[];
  denied: string[];
}
export interface RingLimits { required: readonly [number, number]; bonusMax: number }
export type RingGate = 'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6' | 'G7' | 'G8';

const S_BIT = 1 << 18;
const HARD_HEARTS = 'jqxz';

export const compareWords = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function maskOf(letters: string): number {
  let mask = 0;
  for (let i = 0; i < letters.length; i++) mask |= 1 << (letters.charCodeAt(i) - 97);
  return mask;
}
export function bitCount(mask: number): number {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
}
/** The letters of a mask, a to z. */
export function lettersOf(mask: number): string {
  let out = '';
  for (let i = 0; i < 26; i++) if (mask & (1 << i)) out += String.fromCharCode(97 + i);
  return out;
}
/** Seven characters: heart first, then the petals a to z. */
export function ringString(mask: number, heart: string): string {
  return heart + lettersOf(mask & ~maskOf(heart));
}

/** Every base word of 4+ letters that can be spelled from a set of letters, whatever the heart. */
export function wordsInSet(words: RingWords, mask: number): RingFit[] {
  const fits: RingFit[] = [];
  for (let sub = mask; sub; sub = (sub - 1) & mask) {
    for (const word of words.withMask(sub)) if (word.length >= 4) fits.push({ word, mask: sub });
  }
  return fits.sort((a, b) => compareWords(a.word, b.word));
}

/** Sorts the words of a set into what one heart makes of them. All lists run a to z. */
export function countRing(words: RingWords, fits: readonly RingFit[], mask: number, heart: string): RingCount {
  const heartBit = maskOf(heart);
  const out: RingCount = { required: [], bonus: [], blooms: [], denied: [] };
  for (const fit of fits) {
    if (!(fit.mask & heartBit)) continue;
    if (words.isDenied(fit.word)) {
      out.denied.push(fit.word);
      continue;
    }
    (words.isRequired(fit.word) ? out.required : out.bonus).push(fit.word);
    if (fit.mask === mask) out.blooms.push(fit.word);
  }
  return out;
}

/** The first gate a ring fails, or null when it is good to play. */
export function failedGate(
  words: RingWords, count: RingCount, mask: number, heart: string, limits: RingLimits,
): RingGate | null {
  if (bitCount(mask) !== 7 || mask & S_BIT) return 'G1';
  if (!count.blooms.some((w) => words.isAnswer(w))) return 'G2';
  if (count.denied.length > 0) return 'G3';
  if (HARD_HEARTS.includes(heart)) return 'G4';
  if (!count.required.some((w) => w.length >= 6 && !count.blooms.includes(w))) return 'G5';
  if (count.required.filter((w) => w.length === 4).length > count.required.length * 0.7) return 'G6';
  if (count.required.length < limits.required[0] || count.required.length > limits.required[1]) return 'G7';
  if (count.bonus.length >= limits.bonusMax) return 'G8';
  return null;
}

/** Letter sets a pack ring or a practice ring may be built on: answers with seven distinct letters, no s. */
export function candidateSets(answers: Iterable<string>): number[] {
  const sets = new Set<number>();
  for (const word of answers) {
    const mask = maskOf(word);
    if (bitCount(mask) === 7 && !(mask & S_BIT)) sets.add(mask);
  }
  return [...sets].sort((a, b) => a - b);
}

// Seed streams (spec 4.2). The numbers are frozen: every past match must replay the same for years, so nothing
// here may ever change. Self-contained on purpose; the platform's own generator is not used for game randomness.
import { SEED_WORDS } from './seedWords';
import type { SeedCursor } from './types';

function fmix32(x: number): number {
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}

function computeHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h = Math.imul(h ^ (c & 0xff), 0x01000193);
    h = Math.imul(h ^ (c >>> 8), 0x01000193);
  }
  return fmix32(h);
}

const MEMO = 8;
const memo = new Map<string, number>();

/** 32-bit string hash; the eight most recent strings are remembered. */
export function hash32(text: string): number {
  const known = memo.get(text);
  if (known !== undefined) return known;
  const value = computeHash(text);
  if (memo.size >= MEMO) memo.delete(memo.keys().next().value as string);
  memo.set(text, value);
  return value;
}

/** The n-th 32-bit value of a seed's stream (0 ≤ n < 2^31). */
export function u32(seed: string, n: number): number {
  return fmix32(fmix32((hash32(seed) + Math.imul(n + 1, 0x9e3779b9)) | 0) ^ hash32(`~${seed}`));
}

const TWO_32 = 2 ** 32;

/** `count` fair integers in [0, maxExclusive) and the advanced cursor. */
export function nextInts(cur: SeedCursor, count: number, maxExclusive: number): [number[], SeedCursor] {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > 2 ** 31) {
    throw new RangeError(`nextInts: maxExclusive must be an integer from 1 to 2^31, got ${maxExclusive}`);
  }
  if (!Number.isInteger(count) || count < 0) throw new RangeError(`nextInts: count must be an integer ≥ 0, got ${count}`);
  const limit = TWO_32 - (TWO_32 % maxExclusive);
  const out: number[] = [];
  let n = cur.n;
  while (out.length < count) {
    const v = u32(cur.seed, n);
    n += 1;
    if (v < limit) out.push(v % maxExclusive);
  }
  return [out, { seed: cur.seed, n }];
}

/** One fair integer in [0, maxExclusive) and the advanced cursor. */
export function nextInt(cur: SeedCursor, maxExclusive: number): [number, SeedCursor] {
  const [values, next] = nextInts(cur, 1, maxExclusive);
  return [values[0]!, next];
}

/** A shuffled copy and the advanced cursor. The input is not changed. */
export function shuffled<T>(cur: SeedCursor, items: readonly T[]): [T[], SeedCursor] {
  const out = items.slice();
  let at = cur;
  for (let i = out.length - 1; i >= 1; i--) {
    const [j, next] = nextInt(at, i + 1);
    at = next;
    const swap = out[i]!;
    out[i] = out[j]!;
    out[j] = swap;
  }
  return [out, at === cur ? { seed: cur.seed, n: cur.n } : at];
}

/** An independent stream. Depends only on the seed and the label, never on how far the cursor has moved. */
export function fork(cur: SeedCursor, label: string): SeedCursor {
  return { seed: `${cur.seed}/${label}`, n: 0 };
}

/** A fresh match seed: 21 characters of [0-9a-z]. */
export function newSeed(matchId: string): string {
  const words = new Uint32Array(3);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(words);
  else for (let i = 0; i < 3; i++) words[i] = Math.floor(Math.random() * TWO_32);
  words[0] = (words[0]! ^ hash32(matchId)) >>> 0;
  return Array.from(words, (w) => w.toString(36).padStart(7, '0')).join('');
}

/** Four sea words that name a seed: something two people can read to each other. */
export function seedWords(seed: string): [string, string, string, string] {
  const word = (i: number): string => SEED_WORDS[u32(`${seed}/words`, i) % 256]!;
  return [word(0), word(1), word(2), word(3)];
}

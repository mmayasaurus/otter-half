// Ids derived from a keepsake's source, so both phones land on the same documents without talking (spec 4.1).
import { refKey, type UsRef } from '@/kits/us-common-kit';

function fnv(s: string, basis: number): number {
  let h = basis >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const b36 = (n: number): string => n.toString(36).padStart(7, '0');

/** 14 characters of [a-z0-9]: two 32-bit FNV-1a hashes with different bases. */
export function hash14(s: string): string {
  return b36(fnv(s, 0x811c9dc5)) + b36(fnv(s, 0x01000193));
}

/** The id the common kit gives the keepsake of a source. */
export const kidOf = (source: UsRef): string => `k.${refKey(source)}`;

/** The sealed pair that holds both sides of a keepsake. */
export const pairIdOf = (kid: string): string => `s${hash14(kid)}`;

/** A stable index into a list of `length` lines. */
export const pickIndex = (key: string, length: number): number => Number.parseInt(hash14(key).slice(0, 7), 36) % length;

// Pure day-key arithmetic. A local day key is 'YYYY-MM-DD'; these helpers never look at a clock or a zone.
import { DAY_MS } from './constants';
import type { LocalDay } from './types';

export function dayNumber(key: LocalDay): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / DAY_MS);
}

export function dayFromNumber(n: number): LocalDay {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(key: LocalDay, n: number): LocalDay {
  return dayFromNumber(dayNumber(key) + n);
}

/** Calendar days from a to b (b − a). */
export function daysBetween(a: LocalDay, b: LocalDay): number {
  return dayNumber(b) - dayNumber(a);
}

/** FNV-1a with an avalanche step: a stable 32-bit hash of a string, the same on every phone. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A seeded whole number in 0 … n − 1. */
export function seededInt(seed: string, n: number): number {
  return n <= 1 ? 0 : hash32(seed) % n;
}

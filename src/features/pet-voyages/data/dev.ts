// Fast mode for trying a whole trip in a minute. Both switches need a development build.
import { VOYAGE } from '../logic/config';

const KEY = 'pet-voyages.fast';

/** `?fast=1` on the Lookout stores the flag for this browser. */
export function readFastFlag(search: string): void {
  if (!import.meta.env.DEV || new URLSearchParams(search).get('fast') !== '1') return;
  try { localStorage.setItem(KEY, '1'); } catch { console.warn('[pet-voyages] fast mode needs browser storage'); }
}
/**
 * 1 = real time. The stored '1' means the usual fast mode; a larger number is the divisor itself, for a trip that
 * leaves time to look around (the two-phone script uses it).
 */
export function speed(): number {
  if (!import.meta.env.DEV) return 1;
  try {
    const n = Number(localStorage.getItem(KEY));
    return n === 1 ? VOYAGE.fastDivisor : n > 1 ? n : 1;
  } catch { return 1; }
}
export const isFast = (): boolean => speed() > 1;

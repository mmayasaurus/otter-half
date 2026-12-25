// Fast mode for trying a whole trip in a minute. Both switches need a development build.
const KEY = 'pet-voyages.fast';

/** `?fast=1` on the Lookout stores the flag for this browser. */
export function readFastFlag(search: string): void {
  if (!import.meta.env.DEV || new URLSearchParams(search).get('fast') !== '1') return;
  try { localStorage.setItem(KEY, '1'); } catch { console.warn('[pet-voyages] fast mode needs browser storage'); }
}
export function isFast(): boolean {
  if (!import.meta.env.DEV) return false;
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

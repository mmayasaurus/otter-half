import type { Seat } from './types';

export const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

export const clock = (): number => performance.now();

const said = new WeakMap<object, Set<string>>();

/** console.warn at most once per owner (a spec, a handle, a strategy) and key. */
export function warnOnce(owner: object, key: string, message: string): void {
  let keys = said.get(owner);
  if (!keys) said.set(owner, (keys = new Set()));
  if (keys.has(key)) return;
  keys.add(key);
  console.warn(`[the Tide] ${message}`);
}

/** Structural equality for plain JSON values. A key holding `undefined` counts as absent. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameJson(a[i], b[i])) return false;
    return true;
  }
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  for (const k of Object.keys(x)) if (!sameJson(x[k], y[k])) return false;
  for (const k of Object.keys(y)) if (y[k] !== undefined && x[k] === undefined) return false;
  return true;
}

import { hash32 } from './rng';

export const clamp = (n: number, lo: number, hi: number): number => (n < lo ? lo : n > hi ? hi : n);
/** Floor that also swallows NaN, infinities and -0: engine numbers are always plain integers. */
export const int = (n: unknown, fallback = 0): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.floor(n) + 0 || 0 : fallback;
/** `floor(x * pct / 100)`. */
export const pct = (x: number, p: number): number => Math.floor((x * p) / 100);
export const sum = <T>(xs: readonly T[], f: (x: T) => number): number => xs.reduce((n, x) => n + f(x), 0);
export const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** Arrays from stored or authored JSON: anything else reads as empty. */
export const arr = <T>(x: readonly T[] | null | undefined): readonly T[] => (Array.isArray(x) ? x : []);

/** Compare by UTF-16 code unit: never locale-aware. */
export const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function clone<T>(x: T): T {
  if (Array.isArray(x)) return x.map(clone) as T;
  if (typeof x === 'object' && x !== null) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(x)) {
      const v = (x as Record<string, unknown>)[k];
      if (v !== undefined) out[k] = clone(v);
    }
    return out as T;
  }
  return x;
}

/** Canonical JSON: keys sorted by code unit, `undefined` dropped, no spaces. */
export function canonical(x: unknown): string {
  if (Array.isArray(x)) return '[' + x.map((v) => (v === undefined ? 'null' : canonical(v))).join(',') + ']';
  if (typeof x === 'object' && x !== null) {
    const o = x as Record<string, unknown>;
    const parts: string[] = [];
    for (const k of Object.keys(o).sort(byCode)) if (o[k] !== undefined) parts.push(JSON.stringify(k) + ':' + canonical(o[k]));
    return '{' + parts.join(',') + '}';
  }
  return JSON.stringify(x) ?? 'null';
}

export const hashOf = (x: unknown): string => hash32(canonical(x)).toString(16).padStart(8, '0');

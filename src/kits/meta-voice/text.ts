// Pure text helpers of the Otter Voice (spec 4.14). No React, no platform imports, no randomness.
import { isDev } from './env';
import type { Vars } from './types';

/** Thrown in dev and test builds when copy is put together wrongly (a missing variable, an unknown key). */
export class CopyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CopyError';
  }
}

const hasValue = (v: unknown): v is string | number => v !== null && v !== undefined && v !== '';

/** "1,250" · "2.5" · "3" for 3.04 · "−4" with a real minus sign. Fixed format on every phone, no Intl. */
export function num(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Math.round(Math.abs(n) * 10) / 10;
  const whole = Math.floor(rounded);
  const tenth = Math.round((rounded - whole) * 10);
  const grouped = String(whole).replace(/\B(?=(\d{3})+$)/g, ',');
  const body = tenth === 0 ? grouped : `${grouped}.${tenth}`;
  return n < 0 && rounded !== 0 ? `\u2212${body}` : body;
}

/** The word only: `pluralWord(2, 'Shell', 'Shells')` → "Shells". Singular only when |n| is exactly 1. */
export function pluralWord(n: number, one: string, many: string): string {
  return Math.abs(n) === 1 ? one : many;
}

/** The number and the word: "3 Shells", "1 Shell", "0 Shells". */
export function plural(n: number, one: string, many: string): string {
  return `${num(n)} ${pluralWord(n, one, many)}`;
}

/** "a" · "a and b" · "a, b and c" · with `max`: "a, b, c and 2 more". Empty items are dropped. */
export function joinList(items: readonly string[], opts?: { max?: number }): string {
  const list = items.map((item) => item.trim()).filter((item) => item !== '');
  const max = opts?.max;
  if (max !== undefined && max >= 1 && list.length > max) {
    return `${list.slice(0, max).join(', ')} and ${num(list.length - max)} more`;
  }
  if (list.length <= 1) return list[0] ?? '';
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/** Shortens to at most `max` code points, preferring a word boundary, and ends with "…". */
export function clip(text: string, max: number): string {
  const points = Array.from(text);
  if (points.length <= max) return text;
  if (max <= 0) return '';
  let slice = points.slice(0, max - 1);
  const next = points[max - 1] ?? '';
  if (!/\s/u.test(next)) {
    const floor = Math.floor(max * 0.6);
    let space = -1;
    for (let i = slice.length - 1; i >= floor; i--) {
      if (/\s/u.test(slice[i]!)) {
        space = i;
        break;
      }
    }
    if (space >= 0) slice = slice.slice(0, space);
  }
  return `${slice.join('').replace(/[\s,;:.-]+$/u, '')}\u2026`;
}

/** Upper-cases the first letter and leaves the rest alone. */
export function cap(text: string): string {
  const points = Array.from(text);
  if (points.length === 0) return text;
  return points[0]!.toUpperCase() + points.slice(1).join('');
}

/** "Jess's", always with 's. Empty in, empty out. */
export function possessive(name: string): string {
  return name === '' ? '' : `${name}'s`;
}

/** A display name that fits `max` code points: the name, else its first word, else a clipped name. */
export function shortName(name: string, max = 12): string {
  const trimmed = name.trim();
  if (Array.from(trimmed).length <= max) return trimmed;
  const first = trimmed.split(/\s+/u)[0] ?? '';
  if (first !== '' && Array.from(first).length <= max) return first;
  return clip(trimmed, max);
}

/** 32-bit FNV-1a over UTF-16 code units. The same number on every phone. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Stable variety: the same seed always picks the same variant. Never Math.random. */
export function pick<T>(variants: readonly T[], seed: string): T {
  if (variants.length === 0) throw new CopyError('pick() needs at least one variant');
  return variants[fnv1a(seed) % variants.length]!;
}

const PRONOUN_DEFAULTS: Readonly<Record<string, string>> = {
  their: 'their',
  them: 'them',
  theirs: 'theirs',
  themself: 'themself',
};

function lookup(vars: Vars, name: string): string | number | undefined {
  const own = Object.hasOwn(vars, name) ? vars[name] : undefined;
  if (hasValue(own)) return own;
  return Object.hasOwn(PRONOUN_DEFAULTS, name) ? PRONOUN_DEFAULTS[name] : undefined;
}

const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
const show = (v: string | number): string => (typeof v === 'number' ? num(v) : v);

/**
 * Fills `{name}`, `{Name}` (first letter upper-cased) and `{n|one|many}` (the word only) in one
 * left-to-right pass. Inserted values are never scanned again. A placeholder with no value throws a
 * CopyError in dev and test builds; in production it prints nothing and the sentence is tidied.
 */
export function fill(template: string, vars: Vars = {}): string {
  let missing = false;
  const out = template.replace(/\{([^{}]*)\}/g, (_whole, inner: string) => {
    const parts = inner.split('|');
    const name = parts[0]!.trim();
    if (parts.length > 1) {
      const count = lookup(vars, name);
      if (parts.length === 3 && count !== undefined && Number.isFinite(Number(count))) {
        return pluralWord(Number(count), parts[1]!, parts[2]!);
      }
    } else {
      const exact = lookup(vars, name);
      if (exact !== undefined) return show(exact);
      const lowered = lowerFirst(name);
      if (lowered !== name) {
        const value = lookup(vars, lowered);
        if (value !== undefined) return cap(show(value));
      }
    }
    if (isDev()) throw new CopyError(`missing {${name}} in "${template}"`);
    missing = true;
    return '';
  });
  if (!missing) return out;
  return out
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,!?:])/g, '$1')
    .trim();
}

/** True when a variable is usable in a sentence: not null, not undefined, not ''. */
export function hasVar(vars: Vars | undefined, name: string): boolean {
  return vars !== undefined && hasValue(vars[name]);
}

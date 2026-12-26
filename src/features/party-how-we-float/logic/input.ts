// A half-given answer on screen, and when it is good enough for Next (spec 4.2). Pure.
import type { FloatAnswer, Rating, Three } from '../types';
import { MIN_RATED } from './fuzzies';

export const OTHER_MAX = 40;

export interface Raw {
  opt?: string;
  other: string;
  v?: number;
  top: string[];
  rates: Record<string, Rating>;
  own: string;
}
export const EMPTY: Raw = { other: '', top: [], rates: {}, own: '' };
export type InputForm = 'pick' | 'slide' | 'rank' | 'toss' | 'rate' | 'guess';

export function rawFrom(a: FloatAnswer | null | undefined): Raw {
  if (!a) return EMPTY;
  switch (a.k) {
    case 'pick': return 'other' in a ? { ...EMPTY, other: a.other } : { ...EMPTY, opt: a.opt };
    case 'slide': return { ...EMPTY, v: a.v };
    case 'rank': case 'guess': return { ...EMPTY, top: [...a.top] };
    case 'toss': return { ...EMPTY, opt: a.opt };
    case 'rate': return { ...EMPTY, rates: { ...a.r }, own: a.own ?? '' };
  }
}

/** The finished answer, or null while something is missing. */
export function answerFrom(form: InputForm, raw: Raw): FloatAnswer | null {
  switch (form) {
    case 'pick': {
      const other = raw.other.trim();
      if (other) return { k: 'pick', other };
      return raw.opt ? { k: 'pick', opt: raw.opt } : null;
    }
    case 'slide': return raw.v === undefined ? null : { k: 'slide', v: raw.v };
    case 'rank': case 'guess': return raw.top.length === 3 ? { k: form, top: [...raw.top] as Three } : null;
    case 'toss': return raw.opt === 'a' || raw.opt === 'b' ? { k: 'toss', opt: raw.opt } : null;
    case 'rate': {
      const own = raw.own.trim();
      return Object.keys(raw.rates).length >= MIN_RATED ? { k: 'rate', r: { ...raw.rates }, ...(own ? { own } : {}) } : null;
    }
  }
}

/** Tap to give the next place; tap again to take it back, and the others close up. A fourth tap changes nothing. */
export function toggleThree(top: readonly string[], id: string): string[] {
  if (top.includes(id)) return top.filter((x) => x !== id);
  return top.length < 3 ? [...top, id] : [...top];
}

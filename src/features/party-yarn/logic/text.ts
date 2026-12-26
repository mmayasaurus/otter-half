// Cleaning, counting and the sliver (spec 4.4). Everything is plain text and stays plain text.
import type { MemberId, Vis } from './types';

/** Code points, so that one emoji counts as one character. */
export const countChars = (s: string): number => Array.from(s).length;
export function clip(s: string, max: number): string {
  const chars = Array.from(s);
  return chars.length <= max ? s : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

/** The same, but counted the way a string's length is, for limits checked with `.length`. Never cuts an emoji in half. */
export function clipUnits(s: string, max: number): string {
  if (s.length <= max) return s;
  let out = '';
  for (const char of s) {
    if (out.length + char.length > max - 1) break;
    out += char;
  }
  return `${out.trimEnd()}…`;
}

export function cleanLine(raw: string): string {
  return raw.normalize('NFC')
    .replace(/[\n\r\t\v\f\u0085\u2028\u2029]+/g, ' ')
    // Control characters, invisible direction marks and lone surrogates; joiners stay, emoji need them.
    .replace(/[\p{Cc}\p{Cs}\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}
export const cleanTitle = cleanLine;
export const fits = (s: string, min: number, max: number): boolean => {
  const n = countChars(s);
  return n >= min && n <= max;
};

export interface Kept { turn: number; by: MemberId | null; text: string }
export type SliverView =
  | { kind: 'blank' }
  | { kind: 'line'; text: string }
  | { kind: 'words'; text: string; clipped: boolean }
  | { kind: 'all'; pages: Kept[] };

const SLIVER_WORDS = 5;
export function lastWords(text: string, n = SLIVER_WORDS): { text: string; clipped: boolean } {
  const words = text.split(/\s+/).filter(Boolean);
  return words.length > n ? { text: words.slice(-n).join(' '), clipped: true } : { text: words.join(' '), clipped: false };
}

/** What the writer may see. `pages` = the opener and every kept line before this turn, in order. */
export function sliver(pages: readonly Kept[], vis: Vis): SliverView {
  const prev = pages.at(-1);
  if (!prev) return { kind: 'blank' };
  if (vis === 'all') return { kind: 'all', pages: [...pages] };
  return vis === 'words' ? { kind: 'words', ...lastWords(prev.text) } : { kind: 'line', text: prev.text };
}

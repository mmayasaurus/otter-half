// What counts as an answer, and when two of them are the same (spec 4.5). Nothing is looked up in a dictionary.
import { sharesStem } from '@/kits/word-kit';
import { ANSWER_MAX } from '../config';

export type Relation = 'exact' | 'stem' | 'different';
export type StemFn = (a: string, b: string) => boolean;

/** What is stored and shown: trimmed, single spaces, cut to size. Case and accents stay as typed. */
export function tidy(raw: string, max = ANSWER_MAX): string {
  const text = raw.trim().replace(/\s+/gu, ' ');
  return Array.from(text).length <= max && text.length <= max ? text : cutTo(text, max).trimEnd();
}

/** At most `max` UTF-16 units, never through the middle of a character. */
function cutTo(text: string, max: number): string {
  let out = '';
  for (const ch of text) {
    if (out.length + ch.length > max) break;
    out += ch;
  }
  return out;
}

const WHOLE: Readonly<Record<string, string>> = { æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ß: 'ss' };

export function clean(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[æœøłđß]/gu, (ch) => WHOLE[ch]!)
    .replace(/&/gu, ' and ')
    .trim();
}

/** Drops one leading article, unless nothing would be left. */
export function stripArticle(cleaned: string): string {
  const rest = /^(?:an|a|the) (.*)$/su.exec(cleaned)?.[1];
  return rest !== undefined && /[\p{L}\p{N}]/u.test(rest) ? rest.trimStart() : cleaned;
}

export function lead(text: string): string {
  return /[a-z0-9]/u.exec(stripArticle(clean(text)))?.[0] ?? '';
}

export const onLetter = (text: string, letter: string): boolean => lead(text) === letter;

export const present = (text: string, letter: string): boolean => text !== '' && onLetter(text, letter);

/** The words that count: split at spaces and hyphens, without a leading article or loose punctuation. */
export const wordsOf = (text: string): string[] =>
  stripArticle(clean(text)).split(/[\s\p{Pd}]+/u).filter((part) => /[\p{L}\p{N}]/u.test(part));

/** Two or more words, every one of them on the letter. */
export function allLetter(text: string, letter: string): boolean {
  const words = wordsOf(text);
  return words.length >= 2 && words.every((word) => /[a-z0-9]/u.exec(word)?.[0] === letter);
}

export const squash = (text: string): string => stripArticle(clean(text)).replace(/[^a-z0-9]/gu, '');

/** Takes a plain plural off a squashed key. */
export function fold(key: string): string {
  if (key.length < 4) return key;
  if (key.length >= 5 && key.endsWith('ies')) return `${key.slice(0, -3)}y`;
  if (/(?:ss|sh|ch|x|z)es$/u.test(key)) return key.slice(0, -2);
  return /s$/u.test(key) && !/(?:ss|us|is)$/u.test(key) ? key.slice(0, -1) : key;
}

const PLAIN = /^[a-z]{3,}$/u;

/** For two answers that are both present. */
export function relation(a: string, b: string, stem: StemFn = sharesStem): Relation {
  const ka = squash(a);
  const kb = squash(b);
  if (ka === kb) return 'exact';
  if (fold(ka) === fold(kb)) return 'stem';
  return PLAIN.test(ka) && PLAIN.test(kb) && stem(ka, kb) ? 'stem' : 'different';
}

/** Shortens the longest answers, by whole characters, until the net fits the sealed document (spec 11, note 2). */
export function fitNet(answers: readonly string[], maxBytes: number): string[] {
  const out = [...answers];
  const size = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
  while (size(out) > maxBytes) {
    const longest = out.reduce((best, text, i) => (size(text) > size(out[best]) ? i : best), 0);
    if (out[longest] === '') break;
    out[longest] = Array.from(out[longest]!).slice(0, -1).join('').trimEnd();
  }
  return out;
}

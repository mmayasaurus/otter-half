// The key grammar of a strings record (spec 4.16): dot-separated segments, some of them reserved.
import { shortName } from '../text';

const NUDGE = ['notice', 'push', 'nudge', 'digest'];

export const segments = (key: string): string[] => key.split('.');

export const hasSegment = (key: string, ...names: readonly string[]): boolean =>
  segments(key).some((segment) => names.includes(segment));

/** Notifications and nudges: the partner allow-list applies and nothing hard can be waived. */
export const isNudgeKey = (key: string): boolean => hasSegment(key, ...NUDGE);

/** `win.2` → `win`; keys without a variant number are returned as they are. */
export const withoutVariant = (key: string): string => key.replace(/\.\d+$/, '');

export const excerptOf = (text: string): string => Array.from(text.trim()).slice(0, 60).join('');

const PLACEHOLDER_CASE = /\{([A-Z])([^{}|]*)\}/g;
/** `{Partner}` reads as `{partner}` for every check. */
export const lowerPlaceholders = (text: string): string =>
  text.replace(PLACEHOLDER_CASE, (_whole, first: string, rest: string) => `{${first.toLowerCase()}${rest}}`);

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The form every pattern reads: NFKC, straight quotes, single spaces. */
export const straighten = (raw: string): string =>
  raw
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

/** First words that are too ordinary to stand for a person: "The Great Mango" shortens to "The". */
const ORDINARY = ['the', 'a', 'an', 'my', 'our', 'your'];

/** How a display name turns up in copy: in full, or as shortName() writes it in a notice; raw or straightened. */
function formsOf(name: string): string[] {
  const short = shortName(name);
  const forms = ORDINARY.includes(short.toLowerCase()) ? [name] : [name, short];
  return forms.flatMap((form) => [form, straighten(form)]);
}

/** Swaps names (two or more characters, whole word, exact case), in full or shortened, for a placeholder. */
export function replaceNames(text: string, names: readonly string[] | undefined, placeholder: string): string {
  return replaceWhole(text, (names ?? []).flatMap((name) => formsOf(name.trim())), placeholder);
}

/** Swaps the couple's own words for a placeholder no rule looks for. A member's name stays a name, also when quoted. */
export function replaceQuoted(text: string, quoted: readonly string[] | undefined, names: readonly string[] | undefined): string {
  const people = (names ?? []).flatMap((name) => formsOf(name.trim()));
  const own = (quoted ?? []).flatMap((words) => [words.trim(), straighten(words)]);
  return replaceWhole(text, own.filter((words) => !people.includes(words)), '{own}');
}

function replaceWhole(text: string, words: readonly string[], placeholder: string): string {
  const forms = words.filter((form) => Array.from(form).length >= 2);
  if (forms.length === 0) return text;
  const real = [...new Set(forms)].sort((a, b) => b.length - a.length); // "Sam Lee" before "Sam"
  const any = real.map(escapeRegExp).join('|');
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_])(?:${any})(?=$|[^\\p{L}\\p{N}_])`, 'gu');
  return text.replace(pattern, (_whole, before: string) => before + placeholder);
}

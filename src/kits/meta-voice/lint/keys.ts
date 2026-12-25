// The key grammar of a strings record (spec 4.16): dot-separated segments, some of them reserved.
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

/** Swaps whole-word, exact-case names (two or more characters) for a placeholder. */
export function replaceNames(text: string, names: readonly string[] | undefined, placeholder: string): string {
  const real = (names ?? []).map((name) => name.trim()).filter((name) => Array.from(name).length >= 2);
  if (real.length === 0) return text;
  real.sort((a, b) => b.length - a.length); // "Sam Lee" before "Sam"
  const any = real.map(escapeRegExp).join('|');
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_])(?:${any})(?=$|[^\\p{L}\\p{N}_])`, 'gu');
  return text.replace(pattern, (_whole, before: string) => before + placeholder);
}

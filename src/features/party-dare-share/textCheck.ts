// The small rules of typed dares ("six words", "no letter E", "emoji only"). Pure.

export interface TextCheck {
  /** Inclusive. A word is a whitespace-separated token with a letter or a digit; with `emojiOnly`, one emoji. */
  words?: [number, number];
  /** Inclusive, non-empty lines. */
  lines?: [number, number];
  /** Each must appear as a whole word, in any letter case. */
  includes?: string[];
  /** Letters that may not appear, in any case and with any accent. */
  avoids?: string;
  /** Only emoji and spaces. */
  emojiOnly?: boolean;
}

const NAMES = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const say = (n: number): string => NAMES[n] ?? String(n);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[#*0-9]\uFE0F?\u20E3)/u;
/** What joins the emoji before it: a joiner with the next picture, variation selectors, skin tones, tag letters. */
const SEQUENCE = /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:[\uFE0E\uFE0F\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]|\u200D\p{Extended_Pictographic})*|\p{Regional_Indicator}|[\s\S])/gu;

export function graphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment);
  }
  return graphemesByPattern(text);
}

/** For phones without Intl.Segmenter. */
export function graphemesByPattern(text: string): string[] {
  return text.match(SEQUENCE) ?? [];
}

const inkOf = (text: string): string[] => graphemes(text).filter((g) => g.trim() !== '');
export const countEmoji = (text: string): number => inkOf(text).filter((g) => EMOJI.test(g)).length;
export const isEmojiOnly = (text: string): boolean => inkOf(text).every((g) => EMOJI.test(g));
export const countWords = (text: string): number => text.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
export const countLines = (text: string): number => text.split('\n').filter((l) => l.trim() !== '').length;

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function hasWord(text: string, word: string): boolean {
  const body = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, 'iu').test(text);
}

function outside(have: number, [lo, hi]: [number, number], one: string, many: string): string | null {
  if (have >= lo && have <= hi) return null;
  const want = lo === hi ? `${cap(say(lo))} ${lo === 1 ? one : many}` : `Between ${say(lo)} and ${say(hi)} ${many}`;
  return `${want}${lo === hi && one === 'word' ? ' exactly' : ''}. You have ${say(have)}.`;
}

/** The first condition that is not met gives the hint. */
export function checkText(text: string, check?: TextCheck): { ok: boolean; hint: string } {
  const no = (hint: string) => ({ ok: false, hint });
  if (!check) return { ok: true, hint: '' };
  if (check.emojiOnly && !isEmojiOnly(text)) return no('Emoji only for this one.');
  if (check.words) {
    const hint = check.emojiOnly
      ? outside(countEmoji(text), check.words, 'emoji', 'emoji')
      : outside(countWords(text), check.words, 'word', 'words');
    if (hint) return no(hint);
  }
  if (check.lines) {
    const hint = outside(countLines(text), check.lines, 'line', 'lines');
    if (hint) return no(hint);
  }
  for (const word of check.includes ?? []) if (!hasWord(text, word)) return no(`It needs the word '${word}'.`);
  if (check.avoids) {
    const flat = plain(text);
    const hit = Array.from(plain(check.avoids)).find((l) => flat.includes(l));
    if (hit) return no(`There's ${/[aefhilmnorsx]/.test(hit) ? 'an' : 'a'} ${hit.toUpperCase()} in there.`);
  }
  const only = Object.values(check).filter((v) => v !== undefined).length === 1;
  const exact = check.words && check.words[0] === check.words[1] ? check.words[0] : null;
  return { ok: true, hint: only && exact ? `${cap(say(exact))} ${exact === 1 ? 'word' : 'words'}. Lovely.` : '' };
}

/** The rule in words, shown before anything is typed. */
export function ruleLine(check?: TextCheck): string {
  if (!check) return '';
  const span = ([lo, hi]: [number, number], one: string, many: string) =>
    (lo === hi ? `exactly ${say(lo)} ${lo === 1 ? one : many}` : `${say(lo)} to ${say(hi)} ${many}`);
  const parts: string[] = [];
  if (check.emojiOnly) parts.push('emoji only');
  if (check.words) parts.push(span(check.words, check.emojiOnly ? 'emoji' : 'word', check.emojiOnly ? 'emoji' : 'words'));
  if (check.lines) parts.push(span(check.lines, 'line', 'lines'));
  if (check.includes?.length) parts.push(`with ${check.includes.map((w) => `'${w}'`).join(' and ')} in it`);
  if (check.avoids) parts.push(`no letter ${Array.from(check.avoids.toUpperCase()).join(', ')}`);
  return `The rule: ${parts.join(', ')}.`;
}

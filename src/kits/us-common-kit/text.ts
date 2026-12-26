// Shortening text without breaking a letter or an emoji in half (spec 4.0). Pure, no platform imports.
let segmenter: Intl.Segmenter | null | undefined;

/** What a reader sees as single characters; code points on a runtime without Intl.Segmenter. */
function* letters(s: string): Iterable<string> {
  if (segmenter === undefined) segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  if (!segmenter) yield* s;
  else for (const { segment } of segmenter.segment(s)) yield segment;
}

/** The longest start of `s` that fits in `max` UTF-16 units and ends between two characters. */
export function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  let out = '';
  for (const letter of letters(s)) {
    if (out.length + letter.length > max) break;
    out += letter;
  }
  return out;
}

/** Trimmed and at most `max` long. */
export const cut = (s: string, max: number): string => clip(s.trim(), max).trim();

/** Like cut(), with an ellipsis when something was left out. */
export function shorten(s: string, max: number): string {
  const whole = s.trim();
  return whole.length <= max ? whole : `${clip(whole, max - 1).trimEnd()}…`;
}

export const EMOJI_MAX = 32;
/** One emoji, whole: a couple with skin tones is 15 units long, a flag of a region 14. */
export const oneEmoji = (s: unknown): string => clip(String(s), EMOJI_MAX);

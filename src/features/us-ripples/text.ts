// Shortening what somebody typed without cutting an emoji or an accented letter in half. Pure.
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

/** The longest start of `text` that fits in `max` UTF-16 units and ends between two whole characters. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  let end = 0;
  const letters = segmenter ? Array.from(segmenter.segment(text.slice(0, max + 64)), (s) => s.segment) : Array.from(text);
  for (const letter of letters) {
    if (end + letter.length > max) break;
    end += letter.length;
  }
  return text.slice(0, end);
}

/** Trimmed, and at most `max` long. */
export const cut = (text: string, max: number): string => clip(text.trim(), max).trim();

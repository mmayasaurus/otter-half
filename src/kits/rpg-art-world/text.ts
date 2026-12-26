// Names inside a picture: how wide they will be, and where to cut them. An estimate, so both phones cut at the same letter.
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
/** What a reader calls one character: an emoji family is one, not eleven. */
const letters = (text: string): string[] => (segmenter ? [...segmenter.segment(text)].map((s) => s.segment) : Array.from(text));

/** Width of one character of the display face, as a share of the font size. Generous, so a label is never wider than said. */
function wide(c: string): number {
  if (/^[ .,:;'!|ijlIt()[\]-]$/.test(c)) return 0.36;
  if (/^[mw]$/.test(c)) return 0.88;
  if (/^[MW@%&]$/.test(c)) return 1.02;
  if (/^[\p{Ll}\p{N}]/u.test(c)) return 0.57;
  // Capitals of a script that has them; everything else (Han, Kana, emoji) fills its square.
  return /^\p{Lu}/u.test(c) ? 0.76 : 1.3;
}
export const textWidth = (text: string, size: number): number => letters(text).reduce((n, c) => n + wide(c) * size, 0);

/** Shortens a name to `max` characters and, if given, to `room` units at a font size. The dots count as one of them. */
export function cut(text: string, max: number, room = Infinity, size = 1): string {
  const all = letters(text);
  if (all.length <= max && textWidth(text, size) <= room) return text;
  let keep = Math.min(all.length, max) - 1;
  const short = (): string => `${all.slice(0, keep).join('').trimEnd()}\u2026`;
  while (keep > 1 && textWidth(short(), size) > room) keep--;
  return short();
}

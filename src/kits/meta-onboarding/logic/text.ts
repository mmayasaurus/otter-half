// Text limits are counted in grapheme clusters, so an emoji family is one character to a person and to us.
type Segmenter = { segment(s: string): Iterable<{ segment: string }> };
let segmenter: Segmenter | null | undefined;

export function graphemes(text: string): string[] {
  if (segmenter === undefined) {
    const Ctor = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => Segmenter }).Segmenter;
    segmenter = Ctor ? new Ctor(undefined, { granularity: 'grapheme' }) : null;
  }
  return segmenter ? [...segmenter.segment(text)].map((s) => s.segment) : [...text];
}
export const lengthOf = (text: string): number => graphemes(text).length;
export const clipTo = (text: string, max: number): string => (text.length <= max ? text : graphemes(text).slice(0, max).join(''));
/** Trimmed, inner whitespace collapsed: for names. */
export const tidyName = (text: string, max: number): string => clipTo(text.replace(/\s+/g, ' ').trim(), max).trim();
/** Trimmed at the ends only: for notes and answers. '' when there is nothing in it. */
export const tidyText = (text: unknown, max: number): string => (typeof text === 'string' ? clipTo(text.trim(), max) : '');

/** Small stable hash for seeded choices. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Seeded shuffle: the same seed gives the same order on both phones. */
export function shuffled<T>(items: readonly T[], seed: string): T[] {
  return items
    .map((item, i) => ({ item, key: hash(`${seed}:${i}`) }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.item);
}

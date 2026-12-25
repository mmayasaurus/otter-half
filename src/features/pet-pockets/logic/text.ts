export type CleanText = { ok: true; text: string } | { ok: false; why: 'empty' | 'long' };

/** Length as a person counts it: one emoji code point is one, not two. */
export const textLength = (s: string): number => [...s].length;

/** Trims, folds every run of whitespace into one space, and checks the length. Every written string passes here. */
export function cleanText(raw: string, max: number): CleanText {
  const text = raw.trim().replace(/\s+/gu, ' ');
  if (text === '') return { ok: false, why: 'empty' };
  return textLength(text) > max ? { ok: false, why: 'long' } : { ok: true, text };
}

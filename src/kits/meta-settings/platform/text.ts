// Names as people type them, counted the way people count: by whole characters, not code units.
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

export function countCharacters(text: string): number {
  return segmenter ? Array.from(segmenter.segment(text)).length : Array.from(text).length;
}

export const tidy = (text: string): string => text.normalize('NFC').replace(/\s+/g, ' ').trim();

export type NameCheck = { ok: true; name: string } | { ok: false; why: 'empty' | 'long' };

export function checkName(input: string, max: number): NameCheck {
  const name = tidy(input);
  if (!name) return { ok: false, why: 'empty' };
  return countCharacters(name) > max ? { ok: false, why: 'long' } : { ok: true, name };
}

export const sameName = (a: string, b: string): boolean => tidy(a).toLocaleLowerCase() === tidy(b).toLocaleLowerCase();

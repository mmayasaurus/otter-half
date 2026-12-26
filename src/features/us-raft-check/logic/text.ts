// Small text helpers (spec 4.4, 4.10). English copy only; softCheck never blocks and is never logged.

export type SoftHint = 'always-never' | 'why-you';

export function softCheck(text: string): SoftHint | null {
  const plain = text.replace(/[\u2018\u2019]/g, "'"); // phone keyboards type curly apostrophes
  if (/\byou(?:'re| are)?\s+(?:always|never)\b/i.test(plain)) return 'always-never';
  if (/\bwhy\s+(?:do|don't|can't|won't|are|aren't)\s+you\b/i.test(plain)) return 'why-you';
  return null;
}

/** One line, at most `max` characters, cut at a word where it can be. */
export function cut(text: string, max: number): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const room = line.slice(0, max - 1);
  const space = room.lastIndexOf(' ');
  return `${(space > max * 0.6 ? room.slice(0, space) : room).trimEnd()}…`;
}

/** A week note as list items: newlines, commas and semicolons split it. */
export function splitItems(text: string, max = 20): string[] {
  return text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean).slice(0, max);
}

/** The first non-empty text as a one-line preview. */
export const preview = (texts: readonly (string | undefined)[], max = 90): string => cut(texts.find((t) => t?.trim()) ?? '', max);

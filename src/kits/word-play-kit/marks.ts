// Pure helpers around the three letter marks.
import type { Mark } from '@/kits/word-kit';
import type { TileState } from './types';

/** Keyboard precedence: anchored beats adrift beats gone. */
export const MARK_RANK: Readonly<Record<Mark, number>> = { gone: 1, adrift: 2, anchored: 3 };

export function strongerMark(a: Mark | undefined, b: Mark | undefined): Mark | undefined {
  if (!a) return b;
  if (!b) return a;
  return MARK_RANK[b] > MARK_RANK[a] ? b : a;
}

/** Best mark each letter has ever received; a later weaker mark never downgrades a key. */
export function mergeKeyMarks(guesses: readonly string[], marks: readonly (readonly Mark[])[]): Record<string, Mark> {
  const out: Record<string, Mark> = {};
  guesses.forEach((guess, g) => {
    const row = marks[g];
    if (!row) return;
    [...guess.toLowerCase()].forEach((ch, i) => {
      const best = strongerMark(out[ch], row[i]);
      if (best) out[ch] = best;
    });
  });
  return out;
}

const GLYPH: Readonly<Record<Mark, string>> = { anchored: '■', adrift: '≈', gone: '·' };

/** Spoiler-free text picture of a solve, one line per guess. */
export function resultGlyphText(rows: readonly (readonly Mark[])[]): string {
  return rows.map((row) => row.map((m) => GLYPH[m]).join('')).join('\n');
}

/** 'a' → 'A', 'qu' → 'Qu'. */
export function showLetter(letter: string): string {
  return letter ? letter[0].toUpperCase() + letter.slice(1).toLowerCase() : '';
}

export function tileLabel(p: {
  letter?: string;
  mark?: Mark;
  state?: TileState;
  ownerName?: string;
  value?: number;
}): string {
  const parts: string[] = [p.letter ? `letter ${showLetter(p.letter)}` : 'empty'];
  if (p.mark) parts.push(p.mark);
  if (p.state === 'picked' || p.state === 'locked') parts.push(p.state);
  else if (p.state === 'ghost' && p.letter) parts.push('hidden');
  if (p.ownerName) parts.push(`placed by ${p.ownerName}`);
  if (p.value !== undefined) parts.push(`worth ${p.value}`);
  return parts.join(', ');
}

/** "C anchored, R gone, A adrift" */
export function guessLabel(letters: readonly string[], marks: readonly Mark[]): string {
  return letters.map((ch, i) => `${showLetter(ch)} ${marks[i] ?? ''}`.trim()).join(', ');
}

/** "4 guesses. Guess 1: 1 anchored, 2 adrift. … Guess 4: all anchored." */
export function resultLabel(rows: readonly (readonly Mark[])[]): string {
  const lines = rows.map((row, i) => {
    const anchored = row.filter((m) => m === 'anchored').length;
    const adrift = row.filter((m) => m === 'adrift').length;
    let text: string;
    if (row.length > 0 && anchored === row.length) text = 'all anchored';
    else {
      const bits = [anchored ? `${anchored} anchored` : '', adrift ? `${adrift} adrift` : ''].filter(Boolean);
      text = bits.join(', ') || 'all gone';
    }
    return `Guess ${i + 1}: ${text}.`;
  });
  return [`${rows.length} ${rows.length === 1 ? 'guess' : 'guesses'}.`, ...lines].join(' ');
}

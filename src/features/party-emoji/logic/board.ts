// What the guesser may see of the answer: the shape, and the words found so far (spec 4.3, 4.4). Pure. Nothing that is
// still hidden leaves this file as text.
import { board, warmWords } from './guess';
import type { GlyphState } from './types';
import { secretOf } from './veil';

export type Blank = { w: string } | { n: number; found?: string };
export interface BoardView {
  blanks: Blank[];
  /** for each guess, its words that are in the phrase */
  warm: string[][];
  /** false when the veil cannot be read: the glyph cannot be played on */
  readable: boolean;
}

export function boardOf(s: GlyphState): BoardView {
  const secret = secretOf(s);
  const said = s.guesses.map((g) => g.t);
  if (!secret) return { blanks: s.shape, warm: said.map(() => []), readable: false };
  const now = board(secret.a, said).words;
  return {
    blanks: s.shape.map((b, i): Blank => ('n' in b && now[i]?.found ? { n: b.n, found: now[i].text } : b)),
    warm: said.map((t) => warmWords(secret.a, t)),
    readable: true,
  };
}

/** The blanks as one sentence for a screen reader. */
export const blanksLabel = (blanks: readonly Blank[]): string => blanks.map((b, i) => {
  if ('w' in b) return b.w;
  return b.found ? `word ${i + 1}, found: ${b.found}` : `word ${i + 1}, ${b.n} ${b.n === 1 ? 'letter' : 'letters'}`;
}).join('; ');

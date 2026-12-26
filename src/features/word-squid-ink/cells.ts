// What the paper shows, cell by cell, for both seals; also what a screen reader hears (spec 3.8, 9). Pure.
import type { SealedPhrase } from '@/kits/word-kit';
import { letterSlots } from './rules';

export interface InkCell {
  id: number;
  /** a blank or a letter; otherwise something printed */
  letter: boolean;
  /** what is printed: the letter in its case, a mark, or '' for a blank */
  text: string;
  /** cipher layout: the swapped letter, lower case, and as it is printed */
  cipher?: string;
  cipherText?: string;
  /** which copy of its letter this is, from 0: they bloom one after another */
  nth: number;
}
export interface InkWord { id: number; cells: InkCell[]; letters: number }

type Segments = (text: string) => string[];
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
/** User-perceived characters: an emoji with a skin tone is one cell. */
export const graphemes: Segments = (text) => (segmenter ? [...segmenter.segment(text)].map((s) => s.segment) : Array.from(text));

function split(text: string, cellAt: (ch: string, at: number, id: number) => InkCell | null): InkWord[] {
  const words: InkWord[] = [];
  let cells: InkCell[] = [];
  let id = 0;
  const flush = () => {
    if (cells.length > 0) words.push({ id: words.length, cells, letters: cells.filter((c) => c.letter).length });
    cells = [];
  };
  let at = 0;
  for (const whole of graphemes(text)) {
    // A blank or a letter always stands alone, whatever is stuck to it.
    const parts = whole.length > 1 && /^[_a-z]/i.test(whole) ? [whole[0], whole.slice(1)] : [whole];
    for (const part of parts) {
      if (part === ' ') flush();
      else cells.push(cellAt(part, at, id) ?? { id, letter: false, text: part, nth: 0 });
      id += 1;
      at += part.length;
    }
  }
  flush();
  return words;
}

export function tideWords(sealed: SealedPhrase, caps: readonly number[], open: ReadonlySet<string>): InkWord[] {
  const shown = new Map<number, { ch: string; nth: number }>();
  for (const [ch, slots] of letterSlots(sealed)) if (open.has(ch)) slots.forEach((slot, nth) => shown.set(slot, { ch, nth }));
  const upper = new Set(caps);
  let k = -1;
  return split(sealed.shape, (part, at, id) => {
    if (part !== '_') return null;
    k += 1;
    const here = shown.get(at);
    return { id, letter: true, text: here ? (upper.has(k) ? here.ch.toUpperCase() : here.ch) : '', nth: here?.nth ?? 0 };
  });
}

export function cipherWords(cipherText: string, guess: Readonly<Record<string, string>>): InkWord[] {
  const copies = new Map<string, number>();
  return split(cipherText, (part, _at, id) => {
    if (!/^[a-z]$/i.test(part)) return null;
    const cipher = part.toLowerCase();
    const nth = copies.get(cipher) ?? 0;
    copies.set(cipher, nth + 1);
    const plain = guess[cipher] ?? '';
    return { id, letter: true, cipher, cipherText: part, text: part === cipher ? plain : plain.toUpperCase(), nth };
  });
}

/** Rows a word needs when it is longer than one: every piece but the last ends in a tide mark, which takes a cell. */
export function pieces(cells: readonly InkCell[], columns: number): InkCell[][] {
  if (columns < 3 || cells.length <= columns) return [[...cells]];
  const rows: InkCell[][] = [];
  let rest = [...cells];
  while (rest.length > columns) {
    rows.push(rest.slice(0, columns - 1));
    rest = rest.slice(columns - 1);
  }
  return [...rows, rest];
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (n: number): string => `${NUMBERS[n] ?? n} ${n === 1 ? 'letter' : 'letters'}`;

export function wordLabel(word: InkWord, total: number, layout: 'tide' | 'cipher'): string {
  const said = word.cells.map((c) => {
    if (!c.letter) return c.text;
    const plain = c.text.toUpperCase();
    if (layout === 'tide') return plain || 'blank';
    return plain ? `${c.cipher!.toUpperCase()} guessed as ${plain}` : c.cipher!.toUpperCase();
  }).join(', ');
  return `Word ${word.id + 1} of ${total}, ${count(word.letters)}: ${said}.`;
}

export const readAll = (words: readonly InkWord[], layout: 'tide' | 'cipher'): string =>
  words.map((w) => wordLabel(w, words.length, layout)).join(' ');

/** Words whose every blank is filled with letters that are not in conflict. "Complete", never "correct". */
export const completeWords = (words: readonly InkWord[], conflicts: ReadonlySet<string>): Set<number> =>
  new Set(words.filter((w) => w.letters > 0 && w.cells.every((c) => !c.letter || (c.text !== '' && !conflicts.has(c.text.toLowerCase())))).map((w) => w.id));

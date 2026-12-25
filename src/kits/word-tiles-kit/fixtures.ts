// Boards and lexicons for the unit tests. Imported by tests only; not exported from the kit.
import type { Dictionary } from '@/kits/word-kit';
import { loadTestDictionary, makeTestDictionary } from '@/kits/word-kit/testing';
import { createTestLexicon } from './lexicon';
import { newGame } from './state';
import type { BoardTile, Move, Placement, Seat, TileMode, TileState } from './types';

/** The 21-play fixture of the spec (BM1) and the stuck rack (BM3). */
export const LEXICON_ONE = createTestLexicon('tide tides at ax xi ox do ex on no in en et axe nose snore'.split(' '));
/** The blank fixture (BM2). */
export const LEXICON_TWO = createTestLexicon(
  'tide quit quite quiet qi it ti te re er tier rite inert trine de ed id'.split(' '),
);

const EMPTY_ROW = '...........';

/** Eleven rows (`.` empty, lowercase a tile, uppercase a blank showing that letter) from a few numbered ones. */
export function rows(some: Readonly<Record<number, string>>): string[] {
  return Array.from({ length: 11 }, (_, r) => some[r] ?? EMPTY_ROW);
}

export const TIDE_BOARD = rows({ 5: '..tide.....' });

export interface DiagramOptions {
  racks?: readonly [string, string];
  bagCount?: number;
  turn?: Seat;
  mode?: TileMode;
}

/** A position out of thin air: the board from a diagram, racks as strings, a bag of plain `e`s. */
export function stateFromDiagram(diagram: readonly string[], opts: DiagramOptions = {}): TileState {
  const { racks = ['', ''], bagCount = 40, turn = 0, mode = 'versus' } = opts;
  if (diagram.length !== 11 || diagram.some((row) => row.length !== 11)) throw new Error('A diagram is 11 rows of 11');
  const board = [...diagram.join('')].map((ch): BoardTile | null => {
    if (ch === '.') return null;
    const letter = ch.toLowerCase();
    return { letter, blank: letter !== ch, seat: 0, move: 0 };
  });
  const bag = new Array<string>(bagCount).fill('e');
  return { ...newGame(1, mode), board, racks: [[...racks[0]], [...racks[1]]], bag, bagCount, turn };
}

/** `place('t', 6, 5, 'e', 6, 6)`; an uppercase letter is a blank. */
export function place(...parts: (string | number)[]): Move {
  const tiles: Placement[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    const shown = String(parts[i]);
    const letter = shown.toLowerCase();
    const cell = Number(parts[i + 1]) * 11 + Number(parts[i + 2]);
    tiles.push(letter === shown ? { cell, letter } : { cell, letter, blank: true });
  }
  return { kind: 'place', tiles };
}

/** A real word-kit dictionary over a handful of words, with a vouched set the test can add to while it is in use. */
export function dictionary(
  words: string[],
  vouched: ReadonlySet<string>,
  scope: 'core' | 'long' = 'core',
  deny: string[] = [],
): Dictionary {
  const nice = words.filter((w) => w.length <= 8 && !deny.includes(w));
  const base = makeTestDictionary({ words, scope, deny, common: nice.filter((w) => w.length >= 4), familiar: nice.filter((w) => w.length === 3) });
  return { ...base, has: (word) => base.has(word) || vouched.has(word) };
}

/** The real, committed dictionary: 3 to 8 letters, or 2 to 15 in scope 'long'. */
export const realDictionary = (scope: 'core' | 'long' = 'core'): Dictionary => loadTestDictionary(scope);

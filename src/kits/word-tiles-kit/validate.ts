// Is this move legal? Geometry, rack and bag first (`checkStructure`), then the words (`validateMove`).
import { takeFromRack } from './bag';
import { ALPHABET, MOORING_CELL } from './rules';
import { overlay, scoreless, scorePlacement } from './score';
import type {
  Move, Placement, StructureFailure, StructureResult, TileLexicon, TileState, ValidateResult,
} from './types';

const isLetter = (ch: unknown): ch is string => typeof ch === 'string' && ch.length === 1 && ALPHABET.includes(ch);
const fail = (reason: StructureFailure): StructureResult => ({ ok: false, reason });

/** Same tiles, sorted by cell, with `blank` present only when true: the form every state and log holds. */
export function canonicalTiles(tiles: readonly Placement[]): Placement[] {
  return tiles
    .map((t) => (t.blank ? { cell: t.cell, letter: t.letter, blank: true } : { cell: t.cell, letter: t.letter }))
    .sort((a, b) => a.cell - b.cell);
}

function checkPlace(state: TileState, given: readonly Placement[]): StructureResult {
  const { board, rules } = state;
  const { size } = rules;

  if (!Array.isArray(given) || given.length < 1 || given.length > rules.rackSize) return fail('malformed');
  const seen = new Set<number>();
  for (const t of given) {
    if (!t || !Number.isInteger(t.cell) || t.cell < 0 || t.cell >= size * size) return fail('malformed');
    if (seen.has(t.cell) || !isLetter(t.letter)) return fail('malformed');
    if (t.blank !== undefined && typeof t.blank !== 'boolean') return fail('malformed');
    seen.add(t.cell);
  }
  const tiles = canonicalTiles(given);

  if (tiles.some((t) => board[t.cell])) return fail('cell-taken');
  if (!takeFromRack(state.racks[state.turn], tiles.map((t) => (t.blank ? '?' : t.letter)))) return fail('not-in-rack');

  const first = tiles[0]!.cell;
  const last = tiles[tiles.length - 1]!.cell;
  const sameRow = tiles.every((t) => Math.floor(t.cell / size) === Math.floor(first / size));
  const sameCol = tiles.every((t) => t.cell % size === first % size);
  if (!sameRow && !sameCol) return fail('not-in-line');

  const grid = overlay(board, tiles);
  const step = sameRow ? 1 : size;
  for (let cell = first; cell <= last; cell += step) if (!grid[cell]) return fail('gap');

  if (board.every((tile) => !tile)) {
    if (!seen.has(MOORING_CELL)) return fail('must-cover-mooring');
    if (tiles.length < 2) return fail('too-short');
  } else {
    const touches = tiles.some(({ cell }) => {
      const col = cell % size;
      return Boolean(
        board[cell - size] || board[cell + size] || (col > 0 && board[cell - 1]) || (col < size - 1 && board[cell + 1]),
      );
    });
    if (!touches) return fail('not-connected');
  }
  return { ok: true, scored: scorePlacement(board, rules, tiles, state.turn) };
}

function checkSwap(state: TileState, letters: readonly string[]): StructureResult {
  if (!Array.isArray(letters) || letters.length < 1 || letters.length > state.rules.rackSize) return fail('malformed');
  if (!letters.every((ch) => ch === '?' || isLetter(ch))) return fail('malformed');
  if (!takeFromRack(state.racks[state.turn], letters)) return fail('not-in-rack');
  if (state.bagCount < state.rules.swapMinBag) return fail('bag-too-small');
  return { ok: true, scored: scoreless({ kind: 'swap', letters: letters.slice() }, state.turn) };
}

/** Everything except the dictionary, for the seat to move. The first failure in the order of the rulebook wins. */
export function checkStructure(state: TileState, move: Move): StructureResult {
  if (state.phase === 'over') return fail('game-over');
  switch (move.kind) {
    case 'place':
      return checkPlace(state, move.tiles);
    case 'swap':
      return checkSwap(state, move.letters);
    case 'pass':
      return { ok: true, scored: scoreless({ kind: 'pass' }, state.turn) };
    default:
      return fail('malformed');
  }
}

/** `checkStructure`, then every word formed must be in the lexicon. An unknown word still reports its score. */
export function validateMove(state: TileState, move: Move, lex: TileLexicon): ValidateResult {
  const structure = checkStructure(state, move);
  if (!structure.ok) return structure;
  const { scored } = structure;
  const unknown = [...new Set(scored.words.map((w) => w.word))].filter((word) => !lex.has(word));
  const word = unknown[0];
  if (word === undefined) return structure;
  return {
    ok: false,
    reason: 'unknown-word',
    word,
    unknown,
    beyondDictionary: word.length >= 9 && !lex.knowsLongWords,
    scored,
  };
}

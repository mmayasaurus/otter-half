// Shared by the unit tests only.
import { createTestLexicon } from '@/kits/word-tiles-kit';
import type { Move, TileMode, TileState } from '@/kits/word-tiles-kit';
import { RULES_VERSION, newGame } from '@/kits/word-tiles-kit';
import type { RaftStored } from './defs';
import { LATE_GAME } from './late-game';

/** The first of the small word lists word-tiles-kit tests itself with. */
export const LEXICON_ONE = createTestLexicon('tide tides at ax xi ox do ex on no in en et axe nose snore'.split(' '));

export const stored = (mode: TileMode, log: string[] = [], seed = LATE_GAME.seed): RaftStored => ({ seed, mode, rulesVersion: RULES_VERSION, log });
/** Twelve recorded turns, six each, a blank among them. */
export const twelveMoves = (mode: TileMode = 'versus'): RaftStored => stored(mode, LATE_GAME.log.slice(0, 12));
export const wholeGame = (mode: TileMode = 'versus'): RaftStored => stored(mode, LATE_GAME.log);

/** A position out of thin air. `rows` maps a row to its eleven cells: '.' empty, uppercase a blank. */
export function position(rows: Record<number, string>, o: Partial<TileState> & { mode?: TileMode } = {}): TileState {
  const board = Array.from({ length: 121 }, (_, cell) => {
    const ch = rows[Math.floor(cell / 11)]?.[cell % 11] ?? '.';
    return ch === '.' ? null : { letter: ch.toLowerCase(), blank: ch !== ch.toLowerCase(), seat: 0 as const, move: 0 };
  });
  return { ...newGame(1, o.mode ?? 'versus'), board, ...o };
}
/** `lay('t', 5, 2, 'E', 5, 3)`: an uppercase letter is a blank. */
export function lay(...parts: (string | number)[]): Move {
  const tiles = [];
  for (let i = 0; i < parts.length; i += 3) {
    const shown = String(parts[i]);
    const letter = shown.toLowerCase();
    tiles.push({ cell: Number(parts[i + 1]) * 11 + Number(parts[i + 2]), letter, ...(letter === shown ? {} : { blank: true }) });
  }
  return { kind: 'place', tiles };
}

// Words formed by a set of placed tiles, and what they score. The one scorer behind validation, replay and search.
import { PREMIUM_INFO } from './rules';
import type { BoardTile, Move, Placement, Premium, ScoredMove, ScoredWord, Seat, TileRules } from './types';

export type Axis = 'across' | 'down';
type Shown = { letter: string; blank?: boolean };
/** The board with the new tiles laid on top. */
export type Grid = (Shown | null)[];

export function overlay(board: readonly (BoardTile | null)[], tiles: readonly Placement[]): Grid {
  const grid: Grid = board.slice();
  for (const t of tiles) grid[t.cell] = t;
  return grid;
}

/** The unbroken run of tiles through `cell` along `axis`, in reading order. */
export function runThrough(grid: Grid, size: number, cell: number, axis: Axis): number[] {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const step = axis === 'across' ? 1 : size;
  const lineStart = axis === 'across' ? row * size : col;
  const lineEnd = lineStart + (size - 1) * step;
  let start = cell;
  while (start > lineStart && grid[start - step]) start -= step;
  const cells: number[] = [];
  for (let at = start; at <= lineEnd && grid[at]; at += step) cells.push(at);
  return cells;
}

/** The shared line of two or more tiles; for a lone tile, across when it forms an across word, otherwise down. */
export function mainAxis(grid: Grid, size: number, tiles: readonly Placement[]): Axis {
  if (tiles.length > 1) {
    return Math.floor(tiles[0]!.cell / size) === Math.floor(tiles[1]!.cell / size) ? 'across' : 'down';
  }
  return runThrough(grid, size, tiles[0]!.cell, 'across').length > 1 ? 'across' : 'down';
}

function scoreWord(grid: Grid, rules: TileRules, cells: number[], fresh: ReadonlySet<number>): ScoredWord {
  let word = '';
  let base = 0;
  let multiplier = 1;
  for (const cell of cells) {
    const tile = grid[cell]!;
    word += tile.letter;
    const value = tile.blank ? 0 : (rules.values[tile.letter] ?? 0);
    if (fresh.has(cell)) {
      const premium = PREMIUM_INFO[rules.premiums[cell] ?? 'none'];
      base += value * premium.letter;
      multiplier *= premium.word;
    } else {
      base += value;
    }
  }
  return { word, cells, base, multiplier, score: base * multiplier };
}

/** Scores a structurally legal placement. `tiles` must be sorted by cell. */
export function scorePlacement(
  board: readonly (BoardTile | null)[],
  rules: TileRules,
  tiles: Placement[],
  seat: Seat,
): ScoredMove {
  const size = rules.size;
  const grid = overlay(board, tiles);
  const fresh = new Set(tiles.map((t) => t.cell));
  const axis = mainAxis(grid, size, tiles);
  const cross: Axis = axis === 'across' ? 'down' : 'across';

  const words: ScoredWord[] = [];
  const main = runThrough(grid, size, tiles[0]!.cell, axis);
  if (main.length > 1) words.push(scoreWord(grid, rules, main, fresh));
  for (const t of tiles) {
    const run = runThrough(grid, size, t.cell, cross);
    if (run.length > 1) words.push(scoreWord(grid, rules, run, fresh));
  }

  const premiumsHit: { cell: number; premium: Premium }[] = [];
  for (const t of tiles) {
    const premium = rules.premiums[t.cell] ?? 'none';
    if (premium !== 'none') premiumsHit.push({ cell: t.cell, premium });
  }

  const fullRack = tiles.length === rules.rackSize;
  const bonus = fullRack ? rules.fullRackBonus : 0;
  const score = words.reduce((sum, w) => sum + w.score, bonus);
  return { move: { kind: 'place', tiles }, seat, words, premiumsHit, fullRack, bonus, score };
}

/** Swap and pass: nothing on the board, nothing scored. */
export function scoreless(move: Move, seat: Seat): ScoredMove {
  return { move, seat, words: [], premiumsHit: [], fullRack: false, bonus: 0, score: 0 };
}

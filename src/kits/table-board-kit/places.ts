// Where every piece is drawn: its cell's centre, or its spot in a stack (spec 4.4, 4.5). The layer that draws the pieces and the
// animator that moves them both ask here, so a move begins where the piece stood and ends where it will rest.
import { cellOf, flipPoint } from './geometry';
import type { Point } from './motion';
import { stackSpot } from './riders/points';
import type { Cell, CellId, Geometry, Token } from './types';

export interface Place {
  token: Token;
  cell: Cell;
  x: number;
  y: number;
  /** How many pieces stand here; only on the outermost of a stack too tall to count by eye. */
  numeral: string | null;
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Every piece on a cell the board has, in drawing order. A piece in the air is drawn above the rest, and a stack counts it only
 * once it has landed.
 */
export function placesOf(g: Geometry, tokens: readonly Token[], flip: boolean, flying: ReadonlySet<string> = NONE): Place[] {
  const stacks = new Map<CellId, Token[]>();
  for (const t of tokens) if (t.stack !== undefined) stacks.set(t.cell, [...(stacks.get(t.cell) ?? []), t]);
  for (const list of stacks.values()) list.sort(byStack);
  const ordered = stacks.size || flying.size ? [...tokens].sort((a, b) => Number(flying.has(a.id)) - Number(flying.has(b.id)) || byStack(a, b)) : tokens;
  return ordered.flatMap((token): Place[] => {
    const cell = cellOf(g, token.cell);
    if (!cell) return [];
    const [x, y] = flipPoint(g, cell.x, cell.y, flip);
    const stack = token.stack !== undefined ? stacks.get(token.cell) : undefined;
    if (!stack) return [{ token, cell, x, y, numeral: null }];
    const atBottom = y > g.height / 2;
    const { dx, dy } = stackSpot(cell, stack.indexOf(token), stack.length, atBottom);
    const landed = flying.size ? stack.filter((t) => !flying.has(t.id)) : stack;
    const numeral = flying.has(token.id) ? null : stackSpot(cell, landed.indexOf(token), landed.length, atBottom).numeral;
    return [{ token, cell, x: x + dx, y: y + dy, numeral }];
  });
}

const byStack = (a: Token, b: Token): number => (a.stack ?? 0) - (b.stack ?? 0);

/** The same places by piece id. */
export const spotsOf = (g: Geometry, tokens: readonly Token[], flip: boolean): Map<string, Point> =>
  new Map(placesOf(g, tokens, flip).map((p) => [p.token.id, [p.x, p.y]]));

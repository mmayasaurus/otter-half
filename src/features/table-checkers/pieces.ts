// The board kit's picture of a position. Module level, so the geometry is built once.
import { squareGrid, type Token, type Tone } from '@/kits/table-board-kit';
import type { Seat } from '@/kits/table-core-kit';
import { tokenId } from './playback';
import { cellOf, pieceAt } from './rules';

export const GRID = squareGrid(8, 8, { checkered: true });

export function tokensOf(cells: string): Token[] {
  const out: Token[] = [];
  for (let s = 1; s <= 32; s++) {
    const piece = pieceAt(cells, s);
    if (piece) out.push({ id: tokenId(s), cell: cellOf(s), side: piece.seat, kind: 'checker', crowned: piece.king });
  }
  return out;
}

/** Whoever starts is dark, on both phones. */
export const tonesOf = (first: Seat): [Tone, Tone] => (first === 0 ? ['dark', 'light'] : ['light', 'dark']);

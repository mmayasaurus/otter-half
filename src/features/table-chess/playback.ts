// A move as steps for the board animator (spec 3.3). Pure.
import type { BoardAnim } from '@/kits/table-board-kit';
import { squareOf } from './engine';
import type { MoveEvent } from './rules';

/** The captured piece leaves as the mover lands. */
const CAPTURE_DELAY = 180;
const ROOK_DELAY = 80;

export function stepsOf(e: Pick<MoveEvent, 'from' | 'to' | 'captured' | 'rook' | 'promo'>): BoardAnim[] {
  const token = squareOf(e.from);
  return [
    { t: 'move', token, to: e.to },
    ...(e.captured ? [{ t: 'remove' as const, cell: e.captured.cell, token: squareOf(e.captured.cell), with: true, delay: CAPTURE_DELAY }] : []),
    ...(e.rook ? [{ t: 'move' as const, token: squareOf(e.rook.from), to: e.rook.to, with: true, delay: ROOK_DELAY }] : []),
    ...(e.promo ? [{ t: 'promote' as const, token, cell: e.to, kind: e.promo.toUpperCase() }] : []),
  ];
}

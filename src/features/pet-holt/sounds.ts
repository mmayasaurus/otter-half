// Tapping a sounding piece: the goods kit plays it, the den only keeps one piece from chattering (spec 4.11).
import { playItemSound } from '@/kits/pet-goods-kit';
import type { ItemId } from './types';

export const QUIET_MS = 1200;
const last = new Map<string, number>();

/** Plays the piece's own sound, unless this very piece sounded a moment ago. */
export function ring(pieceId: string, itemId: ItemId, at: number): boolean {
  if (at - (last.get(pieceId) ?? -Infinity) < QUIET_MS) return false;
  last.set(pieceId, at);
  playItemSound(itemId);
  return true;
}

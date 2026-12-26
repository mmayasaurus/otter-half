// Wishlists, pure: order, hints, and what a mark of mine has to say about the wish it was for.
import { sortByPos } from '@/kits/us-plan-kit';
import { HINTS_MAX } from '../constants';
import type { MemberId, OnIt, Row, Wish } from '../types';
import { cleanText } from './text';

export type WishRow = Row<Wish>;

const live = (r: WishRow): boolean => r.data.deletedAt === undefined;
export function wishesOf(rows: readonly WishRow[], owner: MemberId | undefined): { all: WishRow[]; open: WishRow[]; true: WishRow[] } {
  const mine = rows.filter((r) => live(r) && r.data.by === owner);
  const all = sortByPos(mine.map((row) => ({ id: row.id, pos: row.data.pos, row }))).map((x) => x.row);
  return {
    all, open: all.filter((r) => !r.data.got),
    true: all.filter((r) => r.data.got).sort((a, b) => (b.data.got?.at ?? 0) - (a.data.got?.at ?? 0)),
  };
}

export const hinted = (open: readonly WishRow[]): WishRow[] => open.filter((r) => r.data.hintAt !== undefined);
/** Hints first, then the owner's order. */
export const forReader = (open: readonly WishRow[]): WishRow[] => [...hinted(open), ...open.filter((r) => r.data.hintAt === undefined)];
export const canHint = (open: readonly WishRow[], id: string): boolean => hinted(open).filter((r) => r.id !== id).length < HINTS_MAX;

export type MarkState = 'open' | 'has-it' | 'off-list';
export function markState(mark: OnIt, wish: Wish | undefined): { state: MarkState; was?: string } {
  if (!wish || wish.deletedAt !== undefined) return { state: 'off-list' };
  return { state: wish.got ? 'has-it' : 'open', ...(wish.title !== mark.title ? { was: mark.title } : {}) };
}

/** Notes for a plan made from a wish. */
export function notesFrom(wish: Wish, words: { band: (b: NonNullable<Wish['band']>) => string; where: (w: string) => string }, max: number): string {
  return cleanText([wish.note, wish.band && words.band(wish.band), wish.where && words.where(wish.where)].filter(Boolean).join('\n'), max);
}

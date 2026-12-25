// Emotes on the Shared Deck (spec 4.11): at most three each, one per cell, gone for good once covered.
import type { EmoteId, Mark, MarksDoc, Seat, SharedDeckDoc } from './types';

export const MAX_MARKS = 3;

export interface MarkOwner {
  seat: Seat;
  doc: MarksDoc | null | undefined;
}

export interface ShownMark extends Mark {
  seat: Seat;
}

export function markKey(seat: Seat, mark: Mark): string {
  return `${seat}.${mark.cell}.${mark.at}`;
}

type DeckView = Pick<SharedDeckDoc, 'deckNo' | 'swept'>;

/** The marks of one partner that still belong on this deck. `board` hides marks under wood. */
export function liveMarks(owner: MarkOwner, deck: DeckView, board?: ArrayLike<number>): ShownMark[] {
  if (!owner.doc || owner.doc.deckNo !== deck.deckNo) return [];
  const swept = new Set(deck.swept ?? []);
  return owner.doc.marks
    .filter((m) => !swept.has(markKey(owner.seat, m)) && (!board || board[m.cell] === 0))
    .map((m) => ({ ...m, seat: owner.seat }));
}

/**
 * A tap on an empty cell with an emote armed: drop it, change it, or lift it off when it is the same one.
 * A fourth emote replaces the oldest.
 */
export function tapMark(
  owner: MarkOwner, deck: DeckView, board: ArrayLike<number>, cell: number, e: EmoteId, at: number,
): { doc: MarksDoc; change: 'added' | 'changed' | 'removed' } | null {
  if (board[cell] !== 0) return null;
  const mine: Mark[] = liveMarks(owner, deck, board).map(({ cell: c, e: emote, at: t }) => ({ cell: c, e: emote, at: t }));
  const here = mine.find((m) => m.cell === cell);
  const rest = mine.filter((m) => m.cell !== cell);
  if (here?.e === e) return { doc: { deckNo: deck.deckNo, marks: rest }, change: 'removed' };
  const kept = rest.sort((a, b) => a.at - b.at).slice(-(MAX_MARKS - 1));
  return {
    doc: { deckNo: deck.deckNo, marks: [...kept, { cell, e, at }] },
    change: here ? 'changed' : 'added',
  };
}

/** Keys to remember as swept after a bundle lands on `cells`: the new ones plus old ones whose mark is still stored. */
export function coveredMarkKeys(owners: readonly MarkOwner[], deck: DeckView, cells: readonly number[]): string[] {
  const swept = new Set(deck.swept ?? []);
  const out: string[] = [];
  for (const owner of owners) {
    if (!owner.doc || owner.doc.deckNo !== deck.deckNo) continue;
    for (const mark of owner.doc.marks) {
      const key = markKey(owner.seat, mark);
      if (swept.has(key) || cells.includes(mark.cell)) out.push(key);
    }
  }
  return out;
}

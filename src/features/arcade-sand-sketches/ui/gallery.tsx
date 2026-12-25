// The shared gallery's items, built from solves, finished boards and uncovered gifts.
import { useMemo } from 'react';
import { PUZZLES, puzzleById, type PackPuzzle } from '../content/pack';
import type { RibbonId } from '../content/copy';
import { boardDone, boardPuzzle, giftPuzzle, type BoardDoc } from '../data/model';
import { openGift, useBoards, useGifts, usePeople, useSolves, type BoardRow, type GiftRow } from '../data/store';
import { GIFT_SIZE } from '../logic/constants';
import { inkPicture, packPicture, patternPicture, plainPicture, type Picture } from '../render/palette';
import { tryUnpackCells } from '@/kits/arcade-board-kit';

export type GalleryKind = 'solo' | 'together' | 'gift';
export interface GalleryItem {
  key: string; kind: GalleryKind; title: string; at: number; picture: Picture; puzzle?: PackPuzzle; board?: BoardRow; gift?: GiftRow;
}

export function boardPicture(b: BoardDoc, mask: ArrayLike<number>): Picture {
  const puzzle = b.source.k === 'pack' ? puzzleById(b.source.id) : undefined;
  if (puzzle) return packPicture(puzzle);
  return b.source.k === 'pattern' ? patternPicture(b.source.seed, mask) : plainPicture(mask, b.size);
}

export interface OpenedGift { title: string; note: string; prompt?: string; ribbon: RibbonId; picture: Picture }
/** Only for the author, or once it is uncovered. */
export function openedGift(row: GiftRow): OpenedGift | null {
  const puzzle = giftPuzzle(row.id, row.data);
  if (!puzzle) return null;
  const payload = openGift(row.id, row.data);
  const inks = payload && tryUnpackCells(payload.c, 3, GIFT_SIZE * GIFT_SIZE);
  return {
    title: payload?.t ?? 'A sand sketch', note: payload?.n ?? '', prompt: payload?.p, ribbon: row.data.ribbon,
    picture: inks ? inkPicture(inks) : plainPicture(puzzle.mask, GIFT_SIZE),
  };
}

/** Everything I may look at, newest first, and the pictures only my partner has uncovered. */
export function useGallery(): { items: GalleryItem[]; theirs: PackPuzzle[]; loading: boolean } {
  const solves = useSolves();
  const boards = useBoards();
  const gifts = useGifts();
  const { partner } = usePeople();
  return useMemo(() => {
    const byId = new Map(boards.done.map((b) => [b.id, b]));
    const items: GalleryItem[] = [];
    for (const puzzle of PUZZLES) {
      const us = solves.us.get(puzzle.id);
      const solve = us ?? solves.mine.get(puzzle.id);
      if (!solve) continue;
      items.push({
        key: `p-${puzzle.id}`, kind: us ? 'together' : 'solo', title: puzzle.title, at: solve.at, picture: packPicture(puzzle), puzzle,
        board: us?.board ? byId.get(us.board) : undefined,
      });
    }
    for (const board of boards.done) {
      if (board.data.source.k !== 'pattern' || !boardDone(board.data)) continue;
      items.push({
        key: `b-${board.id}`, kind: 'together', title: 'Tide pattern', at: board.data.doneAt ?? board.updatedAt, board,
        picture: boardPicture(board.data, boardPuzzle(board.data)?.mask ?? []),
      });
    }
    for (const gift of gifts.solved) {
      const open = openedGift(gift);
      if (open) items.push({ key: `g-${gift.id}`, kind: 'gift', title: open.title, at: gift.data.solvedAt ?? gift.updatedAt, picture: open.picture, gift });
    }
    items.sort((a, b) => b.at - a.at);
    return { items, theirs: partner ? PUZZLES.filter((p) => solves.theirs.has(p.id) && !solves.has(p.id)) : [], loading: boards.loading || gifts.loading };
  }, [solves, boards, gifts, partner]);
}

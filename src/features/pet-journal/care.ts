// One care entry per finished piece (spec 4.1), and the note about it that floats over whichever screen is open.
import { useSyncExternalStore } from 'react';
import { db } from '@/core/sdk';
import { COVE, CoveError, logCare, undoCare } from '@/kits/pet-cove-kit';
import type { CareResult } from '@/kits/pet-cove-kit';

const SOURCE = 'pet-journal';
export type Piece = 'page' | 'one' | 'tides';
const LABEL: Record<Piece, string> = { page: 'A page in Reed Notes', one: 'A good tide', tides: 'Three Good Tides' };

export interface CareTarget { coll: string; id: string; piece: Piece; item?: string }
export interface CareNews { result: CareResult; target: CareTarget }
let news: CareNews | null = null;
const watchers = new Set<() => void>();
const tell = (next: CareNews | null): void => {
  news = next;
  watchers.forEach((fn) => fn());
};
const watch = (fn: () => void): (() => void) => {
  watchers.add(fn);
  return () => {
    watchers.delete(fn);
  };
};
/** In memory only: after a reload there is nothing left to celebrate. */
export const useCareNews = (): CareNews | null => useSyncExternalStore(watch, () => news, () => null);
export const careNewsSeen = (seen: CareNews): void => {
  if (news === seen) tell(null);
};

/** Always private to me: a glint in the partner's sky would say that a private page exists. */
async function log({ id, piece, item }: CareTarget): Promise<CareResult> {
  const base = { kind: piece === 'page' ? 'reflection' as const : 'gratitude' as const, source: SOURCE, share: 'me' as const };
  if (item) {
    try {
      return await logCare({ ...base, refId: item }); // the goal brings its own title
    } catch (error) {
      if (!(error instanceof CoveError && error.code === 'done-for-today')) throw error;
    }
  }
  return logCare({ ...base, refId: id, label: LABEL[piece] });
}
const patch = (t: CareTarget, careId: string | null): Promise<unknown> =>
  // `private` only matters if another device deleted the document meanwhile: whatever this creates stays with me
  db.merge(t.coll, t.id, { careId }, { private: true });

export async function logPiece(target: CareTarget): Promise<void> {
  try {
    const result = await log(target);
    if (!db.get(target.coll, target.id)) {
      await undoCare(result.entry.id); // let go of while the call was on its way
      return;
    }
    await patch(target, result.entry.id);
    tell({ result, target });
  } catch (error) {
    console.warn(`[${SOURCE}] care`, error); // the writing is safe; only the Warmth is not
  }
}
/** The note's Undo has already taken the care entry back. It never touches the writing. */
export async function careUndone(target: CareTarget): Promise<void> {
  if (db.get(target.coll, target.id)) await patch(target, null);
}
/** Deleting a piece inside the undo window takes its care entry along; later the person still showed up. */
export async function undoRecent(careId: string | undefined, at: number, now: number): Promise<void> {
  if (!careId || now - at >= COVE.undoMs) return;
  if (news?.result.entry.id === careId) tell(null);
  await undoCare(careId);
}

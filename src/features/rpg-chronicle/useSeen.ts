// The bookmark: rpg-chronicle.seen/{memberId}, for its member's eyes only (spec 4.3, 5.2).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, ConflictError, OfflineError, db, now, useDoc, useMe } from '@/core/sdk';
import type { MemberId } from '@/kits/rpg-engine';
import { nextSeen, openWindow, READ_AFTER_MS, type SeenDoc, type Window } from './logic/seen';

export const SEEN = 'rpg-chronicle.seen';

/** Moves the bookmark to the end of a page. Never backwards, whichever of my phones was here first. */
export async function markRead(meId: MemberId, w: Window): Promise<void> {
  await db.load(SEEN);
  const stored = db.get<SeenDoc>(SEEN, meId)?.data;
  const next = nextSeen(stored, w, meId, now());
  if (!next) return;
  if (stored) {
    await db.merge<SeenDoc>(SEEN, meId, { cursor: next.cursor, prev: next.prev });
    return;
  }
  try {
    await db.set<SeenDoc>(SEEN, meId, next, { private: true, ifRev: 0 });
  } catch (err) {
    // offline, or my other phone made the document in this very moment: the page simply stays new until the next visit
    if (!(err instanceof ConflictError || err instanceof OfflineError || err instanceof ApiError)) throw err;
  }
}

/** Where my bookmark is right now; undefined before I have read a page. */
export const useCursor = (): number | undefined => useDoc<SeenDoc>(SEEN, useMe().id).data?.cursor;

export interface SeenApi {
  /** The page I am on. It holds still until I ask for more. null: still opening, or nothing in the book. */
  window: Window | null;
  /** Something was added after this page was opened. */
  more: boolean;
  addMore(): void;
  read(): void;
}

const TICK_MS = 250;
/** `ats`: the times of the entries. `ready`: both they and the bookmark are known. */
export function useSeen(ats: readonly number[], ready: boolean): SeenApi {
  const meId = useMe().id;
  const { data } = useDoc<SeenDoc>(SEEN, meId);
  const [page, setPage] = useState<Window | null>(null);
  if (ready && page === null && ats.length > 0) setPage(openWindow(ats, data));
  const newest = ats.reduce((n, at) => Math.max(n, at), 0);

  const written = useRef(0);
  const read = useCallback((): void => {
    if (!page || page.state === 'quiet' || written.current >= page.to) return;
    written.current = page.to;
    void markRead(meId, page);
  }, [page, meId]);

  // a page counts as read after six seconds on a screen that somebody can see
  const open = page !== null;
  useEffect(() => {
    if (!open) return undefined;
    let shown = 0;
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      shown += TICK_MS;
      if (shown < READ_AFTER_MS) return;
      clearInterval(timer);
      read();
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [open, read]);

  return {
    window: page, more: page !== null && newest > page.to, read,
    addMore: () => setPage((w) => (w ? { from: w.state === 'quiet' ? w.to : w.from, to: newest, state: w.state === 'first' ? 'first' : 'new' } : w)),
  };
}

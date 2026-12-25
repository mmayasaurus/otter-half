// Read cursors: a private one that drives the divider and a shared one that drives "seen" (spec 4.9).
import { useEffect, useMemo, useState } from 'react';
import { db, useCollection, useDoc } from '@/core/sdk';
import { notify } from '@/core/services';
import { COLL, CURSOR_DEBOUNCE_MS, DEFAULT_SHARED_CURSOR, ownCursorId } from '../model';
import type { OwnCursor, SharedCursor } from '../model';
import { maxSeen, newestPartnerId } from '../logic/cursor';
import { background, people } from './env';
import { newKey } from './notify';
import { loadedMessages } from './thread';

const ownDoc = () => db.get<OwnCursor>(COLL.cursors, ownCursorId(people().me.id))?.data;
export const mySharedCursor = (): SharedCursor => ({
  ...DEFAULT_SHARED_CURSOR, ...db.get<SharedCursor>(COLL.cursors, people().me.id)?.data,
});

let waiting: string | undefined;
let timer: ReturnType<typeof setTimeout> | null = null;

/** The highest partner message known to have been on my screen, including one not written yet. */
export const readSoFar = (): string | undefined => maxSeen(ownDoc()?.read, waiting);

export function advance(id: string): void {
  if (id <= (readSoFar() ?? '')) return;
  waiting = id;
  timer ??= setTimeout(flushCursor, CURSOR_DEBOUNCE_MS);
}

/** Write now (leaving the thread, the app going to the background). Cursors only ever move forward. */
export function flushCursor(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  const id = waiting;
  waiting = undefined;
  if (!id || id <= (ownDoc()?.read ?? '')) return;
  const { me } = people();
  background('saving your place', db.merge(COLL.cursors, ownCursorId(me.id), { read: id }, { private: true }));
  const shared = mySharedCursor();
  if (shared.shareSeen && id > (shared.seen ?? '')) {
    background('sharing seen', db.merge(COLL.cursors, me.id, { shareSeen: true, preview: shared.preview, seen: id }));
  }
  if (id >= newestPartnerId(loadedMessages(), me.id)) background('clearing the notice', notify.clear(newKey(me.id)));
}

/** Seen is mutual: switching it off also takes my last mark away; switching it on shares where I am. */
export function setShareSeen(on: boolean): void {
  const { me } = people();
  const { preview } = mySharedCursor();
  background('switching seen', db.merge(COLL.cursors, me.id, { shareSeen: on, preview, seen: on ? readSoFar() ?? null : null }));
}

export function setPeek(on: boolean): void {
  const { me } = people();
  const { shareSeen } = mySharedCursor();
  background('switching message peek', db.merge(COLL.cursors, me.id, { shareSeen, preview: on }));
}

/** My switches and shared mark, with the defaults filled in. */
export function useMyCursor(meId: string): SharedCursor {
  const { data } = useDoc<SharedCursor>(COLL.cursors, meId);
  return useMemo(() => ({ ...DEFAULT_SHARED_CURSOR, ...data }), [data]);
}

const CURSOR_WAIT_MS = 1500;
/** True once my place is known: from this phone, from the server, or because neither answered in time. */
export function useCursorReady(meId: string): boolean {
  const { docs } = useCollection(COLL.cursors);
  const known = docs.some((d) => d.id === ownCursorId(meId));
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let gone = false;
    const done = (): void => {
      if (!gone) setSettled(true);
    };
    const late = setTimeout(done, CURSOR_WAIT_MS);
    void db.load(COLL.cursors).then(done, done);
    return () => {
      gone = true;
      clearTimeout(late);
    };
  }, []);
  return known || settled;
}

// The shared talk-later list: functions and hook (spec 3.5, 4.7).
import { useMemo } from 'react';
import { db, now, useCollection, type Json } from '@/core/sdk';
import { refKey, type UsRef } from '@/kits/us-common-kit';
import { cacheReady, myId, useWakeAt } from './platform';
import { cleanTalkText, copiesOf, findOpen, selectTalkLater } from './talk-logic';
import type { TalkLaterDoc, TalkLaterItem, TalkWhere } from './types';

export const TALK = 'us-seal-kit.talkLater';

/** Saves one item and says whether it was new: an open item for the same target and place is never doubled. */
export async function parkForLater(target: UsRef, text: string, where: TalkWhere): Promise<boolean> {
  const by = myId();
  await cacheReady(TALK);
  const key = refKey(target);
  if (findOpen(db.list<TalkLaterDoc>(TALK), key, where)) return false;
  const item: TalkLaterDoc = { v: 1, target, key, text: cleanTalkText(text) || target.title, by, where, at: now() };
  await db.add<TalkLaterDoc>(TALK, item);
  return true;
}

export async function saveForLater(target: UsRef, text: string, where: TalkWhere): Promise<void> {
  await parkForLater(target, text, where);
}

export function useTalkLater(where?: TalkWhere, o?: { includeDone?: boolean }): TalkLaterItem[] {
  const { docs } = useCollection<TalkLaterDoc>(TALK);
  const includeDone = o?.includeDone === true;
  const tick = useWakeAt(undefined);
  return useMemo(() => selectTalkLater(docs, { where, includeDone, now: now() }), [docs, where, includeDone, tick]);
}

/** Changes an item that still exists (a merge on a missing one would create a broken row) and clears away its copies. */
async function change(id: string, patch: { [K in keyof TalkLaterDoc]?: TalkLaterDoc[K] | null }): Promise<void> {
  await cacheReady(TALK);
  if (!db.get(TALK, id)) return;
  const copies = copiesOf(db.list<TalkLaterDoc>(TALK), id);
  await db.batch([
    { op: 'merge', coll: TALK, id, patch: patch as Json },
    ...copies.map((copy) => ({ op: 'merge' as const, coll: TALK, id: copy, patch: { deletedAt: now() } })),
  ]);
}
export function markTalked(id: string, done = true): Promise<void> {
  return change(id, done ? { doneAt: now(), doneBy: myId() } : { doneAt: null, doneBy: null });
}
export function moveTalkLater(id: string, where: TalkWhere): Promise<void> {
  return change(id, { where });
}
export function removeTalkLater(id: string): Promise<void> {
  return change(id, { deletedAt: now() });
}

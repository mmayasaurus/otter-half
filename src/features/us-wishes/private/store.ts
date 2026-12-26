// The only door to my stash and my "I'm on it" marks (spec 4.5). Read this before changing anything here.
//
//   - No other source file names these two collections, and a test scans for that.
//   - Every operation that can create a document says `private: true`, merges included: a merge onto a document that is
//     gone creates it again, and without the flag it would be created for both of us to see.
//   - Nothing in here, or triggered from here, touches anything shared: no moment, notification, keepsake, reaction,
//     thread, handoff, presence, setting for both, or console line. Even a Shell would be a clue.
import { useMemo } from 'react';
import { db, newId, now, useCollection, type BatchOp, type Json } from '@/core/sdk';
import { useRecentlyRemoved } from '@/kits/us-plan-kit';
import { DAY_MS, PRIVATE_PURGE_DAYS, TITLE_MAX } from '../constants';
import { cleanLine } from '../logic/text';
import { parseOnIt, parseStash, rowsOf, type MemberId, type OnIt, type Row, type StashItem } from '../types';

const STASH = 'us-wishes.stash';
const ONIT = 'us-wishes.onit';
type PrivateColl = typeof STASH | typeof ONIT;
type Patch = Record<string, unknown>;

const setOp = (coll: PrivateColl, id: string, data: StashItem | OnIt): BatchOp => ({ op: 'set', coll, id, data: data as unknown as Json, opts: { private: true } });
/** Null when there is nothing to change: a patch never brings a document back. */
const patchOp = (coll: PrivateColl, id: string, patch: Patch): BatchOp | null =>
  db.get(coll, id)?.data ? { op: 'merge', coll, id, patch: patch as Json, opts: { private: true } } : null;

async function patchPrivate(coll: PrivateColl, id: string, patch: Patch): Promise<'saved' | 'gone'> {
  const op = patchOp(coll, id, patch);
  if (!op) return 'gone';
  await db.batch([op]);
  return 'saved';
}
const markOf = (wishId: string): OnIt | null => parseOnIt(db.get(ONIT, wishId)?.data);

// ── reading ──────────────────────────────────────────────────────────────────────────────────────────────

export function useStash(): { items: Row<StashItem>[]; loading: boolean } {
  const { docs, loading } = useCollection(STASH);
  return { items: useMemo(() => rowsOf(docs, parseStash).filter((r) => r.data.deletedAt === undefined), [docs]), loading };
}
export function useMarks(): { marks: Row<OnIt>[]; loading: boolean } {
  const { docs, loading } = useCollection(ONIT);
  return { marks: useMemo(() => rowsOf(docs, parseOnIt).sort((a, b) => b.data.at - a.data.at), [docs]), loading };
}
export function useRemovedIdeas(): { id: string; title: string; daysLeft: number }[] {
  const rows = useRecentlyRemoved<{ title?: string; deletedAt?: number }>(STASH);
  return useMemo(() => rows.flatMap((r) => (r.data.title ? [{ id: r.id, title: r.data.title, daysLeft: r.daysLeft }] : [])), [rows]);
}
export const getIdea = (id: string): StashItem | null => parseStash(db.get(STASH, id)?.data);

// ── ideas ────────────────────────────────────────────────────────────────────────────────────────────────

export type NewIdea = Pick<StashItem, 'title'> & Partial<Pick<StashItem, 'notes' | 'thought' | 'status' | 'occ' | 'budget' | 'wishId'>>;

/** A plan made from a mark takes the mark with it, in the same batch. */
export async function addIdea(me: MemberId, idea: NewIdea, id = newId()): Promise<string> {
  const data: StashItem = { v: 1, by: me, status: 'idea', createdAt: now(), ...idea };
  const link = idea.wishId ? patchOp(ONIT, idea.wishId, { stashId: id }) : null;
  await db.batch([setOp(STASH, id, data), ...(link ? [link] : [])]);
  return id;
}
export const saveIdea = (id: string, patch: Patch): Promise<'saved' | 'gone'> => patchPrivate(STASH, id, { ...patch, editedAt: now() });

/** The wish goes back to "On it": the mark stays, only its plan is gone. */
export async function removePrivate(id: string): Promise<void> {
  const wishId = getIdea(id)?.wishId;
  const link = wishId && markOf(wishId)?.stashId === id ? patchOp(ONIT, wishId, { stashId: null }) : null;
  const ops = [patchOp(STASH, id, { deletedAt: now() }), link].filter((op) => op !== null);
  if (ops.length) await db.batch(ops);
}
export async function restorePrivate(id: string): Promise<void> {
  const wishId = getIdea(id)?.wishId;
  const mark = wishId ? markOf(wishId) : null;
  const link = wishId && mark && !mark.stashId ? patchOp(ONIT, wishId, { stashId: id }) : null;
  const ops = [patchOp(STASH, id, { deletedAt: null }), link].filter((op) => op !== null);
  if (ops.length) await db.batch(ops);
}
export async function purgePrivate(): Promise<void> {
  await db.load(STASH);
  const old = db.list(STASH).filter((d) => {
    const at = (d.data as { deletedAt?: unknown } | null)?.deletedAt;
    return typeof at === 'number' && now() - at > PRIVATE_PURGE_DAYS * DAY_MS;
  });
  await Promise.all(old.slice(0, 50).map((d) => db.del(STASH, d.id)));
}

// ── "I'm on it" ──────────────────────────────────────────────────────────────────────────────────────────

/** Only a wish of my partner's can be marked. The mark's id is the wish's, and its owner's phone must never write there. */
export async function markWish(me: MemberId, partner: MemberId | null, wish: { id: string; data: { by: MemberId; title: string } }): Promise<'marked' | 'not-yours'> {
  if (partner === null || wish.data.by !== partner || wish.data.by === me) return 'not-yours';
  if (!markOf(wish.id)) await db.batch([setOp(ONIT, wish.id, { v: 1, by: me, title: cleanLine(wish.data.title, TITLE_MAX), at: now() })]);
  return 'marked';
}
export async function dropMark(wishId: string): Promise<void> {
  if (markOf(wishId)) await db.del(ONIT, wishId);
}

// ── giving ───────────────────────────────────────────────────────────────────────────────────────────────

/** My half of showing a gift, for the one batch in store.ts. The shared half is written there, field by field. */
export function givenOps(id: string, givenDay: string, shownAt: number): BatchOp[] {
  const wishId = getIdea(id)?.wishId;
  const given = patchOp(STASH, id, { status: 'given', givenDay, shownAt });
  return [...(given ? [given] : []), ...(wishId && markOf(wishId) ? [{ op: 'del', coll: ONIT, id: wishId } as const] : [])];
}
/** Given and told to nobody: one private field merge, and nothing else moves. */
export const giveQuietly = (id: string, givenDay: string): Promise<'saved' | 'gone'> => patchPrivate(STASH, id, { status: 'given', givenDay });
export const setShown = (id: string, shownAt: number | null): Promise<'saved' | 'gone'> => patchPrivate(STASH, id, { shownAt });

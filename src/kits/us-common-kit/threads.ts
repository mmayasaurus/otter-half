// Comment store (spec 4.6). The sheet and the button are in ui/Thread.tsx.
import { useCallback } from 'react';
import { db, newId, now, useCollection, type Doc, type Json } from '@/core/sdk';
import { notify, settings, useMySetting } from '@/core/services';
import { people, usePeople } from './ctx';
import { refKey } from './ids';
import { cut, snapshotRef } from './keepRules';
import { COLL, background } from './platform';
import { refLink } from './refLink';
import { COMMENT_MAX, canEditComment, commentBody, indexComments, markSeen, type CommentDoc } from './threadRules';
import type { Comment, UsRef } from './types';

const NONE: Comment[] = [];
const indexes = new WeakMap<object, Map<string, Comment[]>>();

function threadOf(docs: Doc<CommentDoc>[], key: string): Comment[] {
  let index = indexes.get(docs);
  if (!index) indexes.set(docs, (index = indexComments(docs)));
  return index.get(key) ?? NONE;
}

/** Oldest first; removed comments are gone for both. */
export function useThread(target: UsRef): Comment[] {
  usePeople();
  const { docs } = useCollection<CommentDoc>(COLL.comments);
  return threadOf(docs, refKey(target));
}

export function useThreadCount(target: UsRef): number {
  return useThread(target).length;
}

const SEEN = 'us-common-kit.threadSeen';

/** When I last had each thread open, on any of my phones, and a stable function that says "just now". */
export function useThreadSeen(): [Record<string, number>, (key: string) => void] {
  const [seen, setSeen] = useMySetting<Record<string, number>>(SEEN, {});
  const mark = useCallback((key: string) => {
    background('marking a thread as read', setSeen(markSeen(settings.getMine<Record<string, number>>(SEEN, {}), key, now())));
  }, [setSeen]);
  return [seen, mark];
}

export const threadNoticeKey = (key: string): string => `us-thread:${key}`;

/** The thread the partner has open right now, as far as an open ThreadSheet on this phone can tell. */
let partnerIsIn: string | null = null;
export function setPartnerThread(key: string | null): void {
  partnerIsIn = key;
}

/** Post a comment: text (1–500 characters) or a sticker. Resolves with its id, or '' when there was nothing to say. */
export async function postComment(target: UsRef, c: { text?: string; sticker?: string }): Promise<string> {
  const p = people();
  const body = commentBody(c);
  if (!p || !body) return '';
  const key = refKey(target);
  const id = newId();
  const doc: CommentDoc = { key, target: snapshotRef(target), by: p.me.id, at: now(), ...body };
  await db.set(COLL.comments, id, doc as unknown as Json);
  if (p.partner && partnerIsIn !== key) {
    background('announcing a comment', notify.partner({
      feature: target.module, kind: 'info', title: `${p.me.name} wrote on ${target.title}`, link: refLink(target), key: threadNoticeKey(key),
    }));
  }
  return id;
}

const mine = (id: string): CommentDoc | null => {
  const p = people();
  const data = p && db.get<CommentDoc>(COLL.comments, id)?.data;
  return data && data.by === p.me.id && data.deletedAt == null ? data : null;
};

/** Change the words of my own comment, within 15 minutes of posting it. */
export async function editComment(id: string, text: string): Promise<void> {
  const data = mine(id);
  const next = cut(text, COMMENT_MAX);
  if (!data || !next || next === data.text || !canEditComment(data, data.by, now())) return;
  await db.merge(COLL.comments, id, { text: next, editedAt: now() });
}

/** Take back my own comment. Nothing happens for an unknown id or one of the partner's. */
export async function removeComment(id: string): Promise<void> {
  const data = mine(id);
  if (!data) return;
  await db.merge(COLL.comments, id, { deletedAt: now() });
  // With my last words gone, "{me} wrote on …" would point at nothing.
  const left = threadOf(db.list<CommentDoc>(COLL.comments), data.key);
  if (!left.some((c) => c.by === data.by)) background('withdrawing a comment notice', notify.clear(threadNoticeKey(data.key)));
}

/** Undo of removeComment, offered for a few seconds after it. */
export async function restoreComment(id: string): Promise<void> {
  const p = people();
  if (p && db.get<CommentDoc>(COLL.comments, id)?.data.by === p.me.id) await db.merge(COLL.comments, id, { deletedAt: null });
}

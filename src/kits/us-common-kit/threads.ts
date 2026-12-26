// Comment store (spec 4.6). The sheet and the button are in ui/Thread.tsx.
import { useCallback } from 'react';
import { db, newId, now, useCollection, type Doc, type Json } from '@/core/sdk';
import { settings, useMySetting } from '@/core/services';
import { people, usePeople, type People } from './ctx';
import { refKey } from './ids';
import { snapshotRef } from './keepRules';
import { announce, withdraw } from './notices';
import { COLL, background } from './platform';
import { refLink } from './refLink';
import { COMMENT_MAX, canEditComment, commentBody, hasNew, indexComments, markSeen, type CommentDoc } from './threadRules';
import { cut } from './text';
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
    background('announcing a comment', announce(p, {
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

/**
 * Change the words of my own comment, within 15 minutes of posting it. False when that is not possible (any more):
 * the caller still has the words and must not throw them away.
 */
export async function editComment(id: string, text: string): Promise<boolean> {
  const data = mine(id);
  const next = cut(text, COMMENT_MAX);
  if (!data || !next || !canEditComment(data, data.by, now())) return false;
  if (next !== data.text) await db.merge(COLL.comments, id, { text: next, editedAt: now() });
  return true;
}

/** With my last words in a thread gone, "{me} wrote on …" would point at nothing. */
async function withdrawNotice(p: People, key: string): Promise<void> {
  const left = threadOf(db.list<CommentDoc>(COLL.comments), key);
  if (left.some((c) => c.by === p.me.id)) return;
  const seenAt = settings.getMine<Record<string, number>>(SEEN, {})[key] ?? 0;
  await withdraw(p, threadNoticeKey(key), !hasNew(left, p.me.id, seenAt));
}

/** Withdrawals that wait for an Undo, by comment id. */
const waiting = new Map<string, { timer: ReturnType<typeof setTimeout>; run(): void }>();
const runWaiting = (): void => {
  if (document.visibilityState === 'hidden') for (const { run } of [...waiting.values()]) run();
};

/**
 * Take back my own comment. Nothing happens for an unknown id or one of the partner's. The partner's notice goes with
 * my last comment: at once, or after `undoMs`, so that an Undo leaves their inbox exactly as it was.
 */
export async function removeComment(id: string, o: { undoMs?: number } = {}): Promise<void> {
  const p = people();
  const data = mine(id);
  if (!p || !data) return;
  await db.merge(COLL.comments, id, { deletedAt: now() });
  const run = (): void => {
    clearTimeout(waiting.get(id)?.timer);
    waiting.delete(id);
    background('withdrawing a comment notice', withdrawNotice(p, data.key));
  };
  if (!o.undoMs) {
    run();
    return;
  }
  // Closing the app ends the wait: afterwards nobody would be here to do it.
  if (!waiting.size) document.addEventListener('visibilitychange', runWaiting);
  waiting.set(id, { timer: setTimeout(run, o.undoMs), run });
}

/** Undo of removeComment, offered for a few seconds after it. */
export async function restoreComment(id: string): Promise<void> {
  const p = people();
  if (!p || db.get<CommentDoc>(COLL.comments, id)?.data.by !== p.me.id) return;
  clearTimeout(waiting.get(id)?.timer);
  waiting.delete(id);
  await db.merge(COLL.comments, id, { deletedAt: null });
}

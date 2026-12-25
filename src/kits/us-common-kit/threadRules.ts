// Threads and reactions — pure rules (spec 4.6).
import type { Doc } from '@/core/sdk';
import { cut } from './keepRules';
import type { Comment, MemberId, UsRef } from './types';

export const COMMENT_MAX = 500;
export const COMMENT_COUNTER_AT = 450;
export const COMMENT_EDIT_MS = 15 * 60_000;
export const THREAD_SEEN_MAX = 200;

export interface CommentDoc {
  key: string;
  target: UsRef;
  by: MemberId;
  at: number;
  text?: string;
  sticker?: string;
  editedAt?: number;
  deletedAt?: number;
}

export interface ReactionDoc { key: string; by: MemberId; emoji: string; at: number }

/** Text or a sticker, not both (a sticker wins). Null when there is nothing to post. */
export function commentBody(c: { text?: string; sticker?: string }): { text: string } | { sticker: string } | null {
  if (typeof c.sticker === 'string' && c.sticker) return { sticker: c.sticker.slice(0, 40) };
  const text = typeof c.text === 'string' ? cut(c.text, COMMENT_MAX) : '';
  return text ? { text } : null;
}

export function canEditComment(c: Pick<Comment, 'by' | 'at' | 'text'>, me: MemberId, nowMs: number): boolean {
  return c.by === me && c.text != null && nowMs - c.at < COMMENT_EDIT_MS;
}

/** Thread key → its comments, oldest first, removed ones left out. */
export function indexComments(docs: readonly Doc<CommentDoc>[]): Map<string, Comment[]> {
  const index = new Map<string, Comment[]>();
  for (const { id, data, pending } of docs) {
    if (!data || data.deletedAt != null || typeof data.key !== 'string') continue;
    const c: Comment = { id, key: data.key, by: data.by, at: data.at, pending };
    if (data.text != null) c.text = data.text;
    if (data.sticker != null) c.sticker = data.sticker;
    if (data.editedAt != null) c.editedAt = data.editedAt;
    const thread = index.get(data.key);
    if (thread) thread.push(c);
    else index.set(data.key, [c]);
  }
  for (const thread of index.values()) thread.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  return index;
}

/** Is there something from the partner newer than the last time I opened this thread? */
export function hasNew(comments: readonly Comment[], me: MemberId, seenAt: number): boolean {
  const last = comments.at(-1);
  return last != null && last.by !== me && last.at > seenAt;
}

/** The seen map with one thread marked, keeping only the most recent keys. */
export function markSeen(seen: Record<string, number>, key: string, at: number): Record<string, number> {
  const entries = Object.entries({ ...seen, [key]: Math.max(at, seen[key] ?? 0) });
  return Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, THREAD_SEEN_MAX));
}

/** Thread key → member id → emoji. */
export function indexReactions(docs: readonly { data: ReactionDoc | null }[]): Map<string, Record<MemberId, string>> {
  const index = new Map<string, Record<MemberId, string>>();
  for (const { data } of docs) {
    if (!data || typeof data.key !== 'string' || !data.emoji) continue;
    index.set(data.key, { ...index.get(data.key), [data.by]: data.emoji });
  }
  return index;
}

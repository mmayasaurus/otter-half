// Inbox rules: collapse ids, unread counts, expiry, nudge throttle. Pure.
import { ownedId } from './ids';

export type NotifyKind = 'turn' | 'nudge' | 'gift' | 'info';
export const NOTIFY_KINDS: readonly NotifyKind[] = ['turn', 'nudge', 'gift', 'info'];

/**
 * One inbox document (`core.inbox/<id>`). Everything a push sender needs is already here — recipient, title,
 * body, link, collapse tag (`key`) and class (`kind`) — so web push can be added by having the server read new
 * documents and record delivery in the reserved `push` field; no migration of existing items.
 */
export interface InboxData {
  /** Document shape version. */
  v: 1;
  /** Recipient member id. */
  to: string;
  /** Sender member id (equal to `to` for a note to self). */
  from: string;
  /** Feature id — badges that feature's tile. */
  feature: string;
  kind: NotifyKind;
  title: string;
  body: string | null;
  /** In-app path to open, e.g. link('table-chess', '/m/abc'). */
  link: string | null;
  /** Collapse key: a newer item with the same key replaces this one; notify.clear(key) removes it. */
  key: string | null;
  /** When it was sent (server-synchronised epoch ms). */
  at: number;
  /** When the recipient read it; null while unread. */
  readAt: number | null;
  /** Reserved for web push delivery state, written by the server once push exists. */
  push?: { sentAt?: number; error?: string } | null;
}

export interface InboxItem extends InboxData {
  id: string;
}

/** Read items disappear a week after they were read. */
export const READ_TTL_MS = 7 * 86_400_000;
/** Unread items quietly expire after 30 days. */
export const UNREAD_TTL_MS = 30 * 86_400_000;
/** At most this many items are kept per member. */
export const MAX_ITEMS = 100;
/** A nudge with the same key can be sent once per hour. */
export const NUDGE_INTERVAL_MS = 3_600_000;

/** The document id for an item with a collapse key: one slot per recipient and key. */
export function collapseId(to: string, key: string): string {
  return ownedId(to, key);
}

/** Newest first. */
export function sortInbox<T extends { at: number; id: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

export function unreadCounts(items: readonly Pick<InboxData, 'feature' | 'readAt'>[]): {
  total: number;
  byFeature: Record<string, number>;
} {
  const byFeature: Record<string, number> = {};
  let total = 0;
  for (const item of items) {
    if (item.readAt != null) continue;
    total += 1;
    byFeature[item.feature] = (byFeature[item.feature] ?? 0) + 1;
  }
  return { total, byFeature };
}

/** Ids of items to delete: long-read, long-ignored, or beyond the newest MAX_ITEMS. */
export function expiredIds(
  items: readonly Pick<InboxItem, 'id' | 'at' | 'readAt'>[],
  now: number,
  opts: { readTtl?: number; unreadTtl?: number; max?: number } = {},
): string[] {
  const readTtl = opts.readTtl ?? READ_TTL_MS;
  const unreadTtl = opts.unreadTtl ?? UNREAD_TTL_MS;
  const max = opts.max ?? MAX_ITEMS;
  const gone = new Set<string>();
  const kept: Pick<InboxItem, 'id' | 'at' | 'readAt'>[] = [];
  for (const item of items) {
    const stale = item.readAt != null ? now - item.readAt >= readTtl : now - item.at >= unreadTtl;
    if (stale) gone.add(item.id);
    else kept.push(item);
  }
  if (kept.length > max) {
    // Over the limit: drop read items first, oldest first; unread ones only if that is not enough.
    const order = [...kept].sort((a, b) => {
      const ar = a.readAt != null ? 0 : 1;
      const br = b.readAt != null ? 0 : 1;
      return ar - br || a.at - b.at;
    });
    for (const item of order.slice(0, kept.length - max)) gone.add(item.id);
  }
  return items.filter((item) => gone.has(item.id)).map((item) => item.id);
}

/** May a nudge be sent now, given when the last one with this key went out? */
export function canNudgeAt(lastAt: number | null | undefined, now: number, interval = NUDGE_INTERVAL_MS): boolean {
  return lastAt == null || now - lastAt >= interval || now < lastAt - interval;
}

/** When the next nudge is allowed (epoch ms); 0 when it is allowed right away. */
export function nextNudgeAt(lastAt: number | null | undefined, now: number, interval = NUDGE_INTERVAL_MS): number {
  return canNudgeAt(lastAt, now, interval) ? 0 : (lastAt as number) + interval;
}

/** Trim and bound user-visible text so one runaway string cannot bloat a document. */
export function clip(text: string | null | undefined, max: number): string | null {
  if (text == null) return null;
  const clean = String(text).trim();
  if (!clean) return null;
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

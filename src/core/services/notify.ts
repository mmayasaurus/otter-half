// Notifications and the inbox.
//
// Documents
//   core.inbox/<id>                        InboxData — one item for one recipient
//       id = <recipientId>.<safeId(key)>   when the item has a collapse key (a newer one replaces it)
//       id = newId()                       otherwise
//   core.nudges/<senderId>.<safeId(key)>   { key, at } — when this member last nudged with that key
import { useEffect, useMemo, useState } from 'react';
import { db, newId, now, useCollection, useSession } from '@/core/sdk';
import type { BatchOp, Doc, Json } from '@/core/sdk';
import { ownedId } from './ids';
import {
  NOTIFY_KINDS,
  NUDGE_INTERVAL_MS,
  canNudgeAt,
  clip,
  collapseId,
  expiredIds,
  nextNudgeAt,
  sortInbox,
  unreadCounts,
} from './inbox.logic';
import type { InboxData, InboxItem, NotifyKind } from './inbox.logic';
import { loadQuietly } from './load';
import * as who from './who';

const INBOX = 'core.inbox';
const NUDGES = 'core.nudges';

export interface NotifyOptions {
  /** Feature id — the item badges this feature's tile and opens it. */
  feature: string;
  title: string;
  body?: string;
  /** In-app path, e.g. link('table-chess', '/m/abc'). Default: the feature's root. */
  link?: string;
  /** 'turn' (it is their move), 'nudge' (a gentle poke, throttled), 'gift', or 'info' (default). */
  kind?: NotifyKind;
  /** Collapse key: a new item with the same key replaces the old one; notify.clear(key) removes it. */
  key?: string;
}

export interface Inbox {
  /** My items, newest first. */
  items: InboxItem[];
  /** How many are unread. */
  unread: number;
  /** Unread per feature id. */
  unreadByFeature: Record<string, number>;
  markRead(id: string): Promise<void>;
  /** Mark everything read, or only one feature's items. */
  markAllRead(feature?: string): Promise<void>;
  /** Remove one item. */
  dismiss(id: string): Promise<void>;
  loading: boolean;
}

function toItem(doc: Doc<InboxData>): InboxItem | null {
  const d = doc.data as Partial<InboxData> | null;
  if (!d || typeof d !== 'object' || typeof d.to !== 'string' || typeof d.title !== 'string') return null;
  return {
    id: doc.id,
    v: 1,
    to: d.to,
    from: typeof d.from === 'string' ? d.from : doc.createdBy,
    feature: typeof d.feature === 'string' ? d.feature : '',
    kind: NOTIFY_KINDS.includes(d.kind as NotifyKind) ? (d.kind as NotifyKind) : 'info',
    title: d.title,
    body: typeof d.body === 'string' ? d.body : null,
    link: typeof d.link === 'string' ? d.link : null,
    key: typeof d.key === 'string' ? d.key : null,
    at: typeof d.at === 'number' ? d.at : doc.createdAt,
    readAt: typeof d.readAt === 'number' ? d.readAt : null,
    push: d.push ?? null,
  };
}

function itemsFor(memberId: string, docs: readonly Doc<InboxData>[]): InboxItem[] {
  const out: InboxItem[] = [];
  for (const doc of docs) {
    const item = toItem(doc);
    if (item && item.to === memberId) out.push(item);
  }
  return sortInbox(out);
}

// Every tile badge and the inbox screen read the same collection; derive once per change, not once per hook.
interface Derived {
  memberId: string;
  items: InboxItem[];
  unread: number;
  unreadByFeature: Record<string, number>;
}
const derivedCache = new WeakMap<object, Derived>();

function derive(memberId: string, docs: Doc<InboxData>[]): Derived {
  const cached = derivedCache.get(docs);
  if (cached && cached.memberId === memberId) return cached;
  const items = itemsFor(memberId, docs);
  const counts = unreadCounts(items);
  const fresh: Derived = { memberId, items, unread: counts.total, unreadByFeature: counts.byFeature };
  derivedCache.set(docs, fresh);
  return fresh;
}

function lastNudge(senderId: string, key: string): number | null {
  const at = db.get<{ at?: number }>(NUDGES, ownedId(senderId, key))?.data?.at;
  return typeof at === 'number' ? at : null;
}

async function send(to: string, opts: NotifyOptions): Promise<string | null> {
  const sender = who.me();
  const title = clip(opts?.title, 120);
  if (!opts || typeof opts.feature !== 'string' || !opts.feature || !title) {
    throw new Error('notify needs a feature id and a title');
  }
  const kind: NotifyKind = NOTIFY_KINDS.includes(opts.kind as NotifyKind) ? (opts.kind as NotifyKind) : 'info';
  const key = typeof opts.key === 'string' && opts.key.trim() ? opts.key.trim() : null;
  const at = now();
  const ops: BatchOp[] = [];

  if (kind === 'nudge') {
    // Nudges are throttled per sender and key (or per feature when no key is given): once an hour at most.
    const nudgeKey = key ?? `feature:${opts.feature}`;
    await loadQuietly(NUDGES);
    if (!canNudgeAt(lastNudge(sender.id, nudgeKey), at)) return null;
    ops.push({ op: 'set', coll: NUDGES, id: ownedId(sender.id, nudgeKey), data: { key: nudgeKey, by: sender.id, at } });
    // Tidy this member's long-expired throttle marks while we are here.
    for (const doc of db.list<{ by?: string; at?: number }>(NUDGES)) {
      const mine = (doc.data?.by ?? doc.createdBy) === sender.id;
      if (mine && typeof doc.data?.at === 'number' && at - doc.data.at > 24 * NUDGE_INTERVAL_MS && ops.length < 50) {
        ops.push({ op: 'del', coll: NUDGES, id: doc.id });
      }
    }
  }

  const data: InboxData = {
    v: 1,
    to,
    from: sender.id,
    feature: opts.feature,
    kind,
    title,
    body: clip(opts.body, 280),
    link: clip(opts.link, 300) ?? `/f/${opts.feature}`,
    key,
    at,
    readAt: null,
  };
  const id = key ? collapseId(to, key) : newId();
  ops.push({ op: 'set', coll: INBOX, id, data: data as unknown as Json });
  await db.batch(ops);
  return id;
}

async function markRead(id: string): Promise<void> {
  const doc = db.get<InboxData>(INBOX, id);
  if (!doc || doc.data?.readAt != null) return;
  await db.merge(INBOX, id, { readAt: now() });
}

async function markAllRead(feature?: string): Promise<void> {
  const member = who.meOrNull();
  if (!member) return;
  await loadQuietly(INBOX);
  const at = now();
  const ops: BatchOp[] = itemsFor(member.id, db.list<InboxData>(INBOX))
    .filter((item) => item.readAt == null && (!feature || item.feature === feature))
    .slice(0, 100)
    .map((item) => ({ op: 'merge', coll: INBOX, id: item.id, patch: { readAt: at } }));
  if (ops.length) await db.batch(ops);
}

async function dismiss(id: string): Promise<void> {
  if (db.get(INBOX, id)) await db.del(INBOX, id);
}

let lastSweep = 0;

/** Delete my expired items (read long ago, ignored for a month, or beyond the size limit). */
async function sweep(): Promise<number> {
  const member = who.meOrNull();
  if (!member) return 0;
  const ids = expiredIds(itemsFor(member.id, db.list<InboxData>(INBOX)), now()).slice(0, 100);
  if (ids.length) await db.batch(ids.map((id) => ({ op: 'del', coll: INBOX, id })));
  return ids.length;
}

export const notify = {
  /**
   * Put an item in the partner's inbox. Resolves with the item id, or null when nothing was sent: there is no
   * partner yet, or it was a nudge and one with the same key went out less than an hour ago.
   */
  async partner(opts: NotifyOptions): Promise<string | null> {
    const other = who.partner();
    if (!other) return null;
    return send(other.id, opts);
  },
  /** Put an item in my own inbox (something finished while I was away, a reminder I set). */
  async me(opts: NotifyOptions): Promise<string | null> {
    return send(who.me().id, opts);
  },
  /**
   * Remove the items with this collapse key — e.g. when the turn has been taken. From both inboxes, or from one only
   * with `{ who: 'me' }` or `{ who: 'partner' }`: the other person's item then stays as it is, read or unread.
   */
  async clear(key: string, opts: { who?: 'both' | 'me' | 'partner' } = {}): Promise<void> {
    const clean = typeof key === 'string' ? key.trim() : '';
    if (!clean) return;
    const whose = opts.who ?? 'both';
    await loadQuietly(INBOX);
    const ids = [whose === 'partner' ? null : who.meOrNull()?.id, whose === 'me' ? null : who.partner()?.id]
      .filter((id): id is string => Boolean(id))
      .map((memberId) => collapseId(memberId, clean))
      .filter((id) => db.get(INBOX, id));
    if (ids.length) await db.batch(ids.map((id) => ({ op: 'del', coll: INBOX, id })));
  },
  /** May I nudge with this key right now? (At most once per hour per key.) Reads the local cache. */
  canNudge(key: string): boolean {
    const member = who.meOrNull();
    return member ? canNudgeAt(lastNudge(member.id, key), now()) : false;
  },
  /** When the next nudge with this key is allowed (epoch ms); 0 when it is allowed now. */
  nextNudgeAt(key: string): number {
    const member = who.meOrNull();
    return member ? nextNudgeAt(lastNudge(member.id, key), now()) : 0;
  },
  markRead,
  markAllRead,
  dismiss,
  /** Delete my expired items now. Runs by itself while the inbox is on screen. */
  sweep,
};

/** May I nudge with this key right now? At most once per hour per key. Same as notify.canNudge. */
export function canNudge(key: string): boolean {
  return notify.canNudge(key);
}

/** My inbox, live: items newest first, unread counts, and the actions on them. */
export function useInbox(): Inbox {
  const memberId = useSession().me?.id ?? '';
  const { docs, loading } = useCollection<InboxData>(INBOX);
  const derived = derive(memberId, docs);

  useEffect(() => {
    // Auto-expiry: at most one sweep a minute, however many components show the inbox.
    if (loading || derived.items.length === 0) return;
    const at = now();
    if (at - lastSweep < 60_000) return;
    lastSweep = at;
    void sweep().catch(() => undefined);
  }, [loading, derived]);

  return useMemo(
    () => ({
      items: derived.items,
      unread: derived.unread,
      unreadByFeature: derived.unreadByFeature,
      markRead,
      markAllRead,
      dismiss,
      loading,
    }),
    [derived, loading],
  );
}

/** Unread items for one feature — the number on its tile. 0 when there is nothing. */
export function useFeatureBadge(featureId: string): number {
  const memberId = useSession().me?.id ?? '';
  const { docs } = useCollection<InboxData>(INBOX);
  return derive(memberId, docs).unreadByFeature[featureId] ?? 0;
}

/** Unread items overall — the number on the inbox bell. */
export function useUnreadCount(): number {
  const memberId = useSession().me?.id ?? '';
  const { docs } = useCollection<InboxData>(INBOX);
  return derive(memberId, docs).unread;
}

/**
 * State for a nudge button: `can` flips back to true by itself when the hour is over.
 * `send` goes through notify.partner with kind 'nudge' and resolves false when it was not sent.
 */
export function useNudge(key: string): {
  can: boolean;
  /** Epoch ms when the next nudge is allowed; 0 when allowed now. */
  nextAt: number;
  send(opts: Omit<NotifyOptions, 'kind' | 'key'>): Promise<boolean>;
} {
  const memberId = useSession().me?.id ?? '';
  const { docs } = useCollection<{ key?: string; at?: number }>(NUDGES);
  const id = ownedId(memberId, key);
  const lastAt = useMemo(() => {
    const at = docs.find((doc) => doc.id === id)?.data?.at;
    return typeof at === 'number' ? at : null;
  }, [docs, id]);
  const tick = useTickAt(lastAt === null ? 0 : lastAt + NUDGE_INTERVAL_MS);
  return useMemo(() => {
    const at = now();
    return {
      can: canNudgeAt(lastAt, at),
      nextAt: nextNudgeAt(lastAt, at),
      send: async (opts) => (await notify.partner({ ...opts, kind: 'nudge', key })) !== null,
    };
    // `tick` is listed so the value is recomputed when the hour is over.
  }, [lastAt, key, tick]);
}

/** Re-render once at a given time (epoch ms on the synchronised clock). Returns a counter that changes then. */
function useTickAt(at: number): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const delay = at - now();
    if (!(delay > 0)) return;
    const timer = setTimeout(() => setCount((c) => c + 1), Math.min(delay + 50, 2_000_000_000));
    return () => clearTimeout(timer);
  }, [at]);
  return count;
}

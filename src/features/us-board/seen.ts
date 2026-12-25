// "New to me", kept privately (spec 4.4). Nothing here is ever written where the partner could read it.
import { isOnBoard } from './layout';
import type { Item, Seen } from './types';

export const NO_SEEN: Seen = { upTo: 0, at: {} };

const seenAt = (seen: Seen, id: string): number => Math.max(seen.upTo, seen.at[id] ?? 0);

/**
 * A doodle note to me that I have not opened. Judged by when it was sent, not by its last change, so ink that the
 * sender adds later never wraps an opened present again.
 */
export function isUnopened(item: Item, seen: Seen, me: string): boolean {
  return item.kind === 'doodle' && item.gift?.to === me && item.by !== me && isOnBoard(item) && item.pinnedAt > seenAt(seen, item.id);
}

export function isNew(item: Item, seen: Seen, me: string): boolean {
  if (!isOnBoard(item)) return false;
  if (item.freshBy !== me && item.freshAt > seenAt(seen, item.id)) return true;
  return isUnopened(item, seen, me);
}

const KEEP_MS = 30 * 86_400_000;

/**
 * The state after I have seen one item. Entries older than 30 days are folded into `upTo`; it never moves closer
 * than that, because a pin drawn offline yesterday and synced today must still arrive as new.
 */
export function markSeen(seen: Seen, items: readonly Item[], id: string, me: string, nowMs: number): Seen {
  const item = items.find((i) => i.id === id);
  if (!item) return seen;
  const at: Record<string, number> = { ...seen.at, [id]: Math.max(item.freshAt, item.pinnedAt, seen.at[id] ?? 0) };
  const next: Seen = { upTo: seen.upTo, at };
  let limit = nowMs - KEEP_MS;
  for (const it of items) if (isNew(it, next, me)) limit = Math.min(limit, it.freshAt - 1, isUnopened(it, next, me) ? it.pinnedAt - 1 : Infinity);
  const upTo = Math.max(seen.upTo, limit);
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const key of Object.keys(at)) {
    const it = byId.get(key);
    if (!it || it.freshAt <= upTo) delete at[key];
  }
  return { upTo, at };
}

/** Two of my devices: whatever either has seen counts as seen. */
export function mergeSeen(a: Seen, b: Seen): Seen {
  const at = { ...a.at };
  for (const [id, t] of Object.entries(b.at)) at[id] = Math.max(at[id] ?? 0, t);
  return { upTo: Math.max(a.upTo, b.upTo), at };
}

export function sameSeen(a: Seen, b: Seen): boolean {
  const keys = Object.keys(a.at);
  return a.upTo === b.upTo && keys.length === Object.keys(b.at).length && keys.every((k) => a.at[k] === b.at[k]);
}

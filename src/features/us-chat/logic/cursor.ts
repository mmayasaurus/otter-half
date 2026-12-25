// Read cursors, "seen", the batched notification count and late-arrival detection (spec 4.2, 4.9, 4.14).
import { isUnsent, maxId } from '../model';
import type { MemberId, Msg, SharedCursor } from '../model';

/** Cursors only move forward (string compare). */
export function maxSeen(current: string | undefined | null, candidate: string | undefined | null): string | undefined {
  const m = maxId(current, candidate);
  return m === '' ? undefined : m;
}

/** My newest message that can carry "seen": not unsent, not pending, not an Ear marker. */
export function latestSent(messages: Msg[], me: MemberId): Msg | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]!;
    if (msg.by === me && !isUnsent(msg.d) && !msg.pending && msg.d.kind !== 'ear') return msg;
  }
  return null;
}

/**
 * The id of the message that shows "seen", or null. Reciprocal: needs my switch on, the partner's switch on,
 * and their cursor at or past my newest delivered message.
 */
export function showSeen(
  messages: Msg[],
  me: MemberId,
  myShareSeen: boolean,
  partnerCursor: Pick<SharedCursor, 'shareSeen' | 'seen'> | undefined,
): string | null {
  if (!myShareSeen) return null;
  if (!partnerCursor || partnerCursor.shareSeen !== true || !partnerCursor.seen) return null;
  const latest = latestSent(messages, me);
  if (!latest) return null;
  return partnerCursor.seen >= latest.id ? latest.id : null;
}

/** The id of the partner's newest message of any kind ('' when none). */
export function newestBy(messages: Msg[], author: MemberId): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]!.by === author) return messages[i]!.id;
  }
  return '';
}

/** The highest id written by someone other than me ('' when none): the furthest my read cursor can go. */
export function newestPartnerId(messages: Msg[], me: MemberId): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]!.by !== me) return messages[i]!.id;
  }
  return '';
}

/**
 * How many of my messages the partner has not seen or answered: my non-unsent messages with an id greater
 * than max(their seen cursor, the id of their newest message). Missing values count as ''.
 */
export function notifyCount(messages: Msg[], me: MemberId, partnerSeen: string | null | undefined): { n: number; latest: Msg | null } {
  const floor = maxId(partnerSeen, newestPartnerId(messages, me));
  let n = 0;
  let latest: Msg | null = null;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]!;
    if (msg.id <= floor) break;
    if (msg.by !== me || isUnsent(msg.d)) continue;
    n += 1;
    if (!latest) latest = msg;
  }
  return { n, latest };
}

/** How many partner messages sit after my read cursor (drives the opening position). */
export function unreadCount(messages: Msg[], me: MemberId, read: string | undefined): number {
  let n = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]!;
    if (read !== undefined && msg.id <= read) break;
    if (msg.by !== me && !isUnsent(msg.d)) n += 1;
  }
  return n;
}

export interface Snapshot {
  /** every message id known at the time */
  ids: ReadonlySet<string>;
  /** months that were loaded at the time */
  months: ReadonlySet<string>;
  /** the highest id known at the time ('' when none) */
  top: string;
}

export function snapshotOf(messages: Msg[], months: Iterable<string>): Snapshot {
  const ids = new Set<string>();
  let top = '';
  for (const msg of messages) {
    ids.add(msg.id);
    if (msg.id > top) top = msg.id;
  }
  return { ids, months: new Set(months), top };
}

/**
 * Late arrivals: partner-authored ids that were not in the previous snapshot of an already-loaded shard and
 * sort below the highest id previously known (a message written offline that surfaced after newer ones).
 */
export function detectLate(prev: Snapshot, next: Msg[], me: MemberId): string[] {
  if (prev.top === '') return [];
  const out: string[] = [];
  for (const msg of next) {
    if (msg.id >= prev.top) break;
    if (msg.by === me || isUnsent(msg.d)) continue;
    if (!prev.months.has(msg.m) || prev.ids.has(msg.id)) continue;
    out.push(msg.id);
  }
  return out;
}

/** Ids at the tail that were not there before (for the "↓ n new" pill and receive effects). */
export function newTailIds(prev: Snapshot, next: Msg[]): Msg[] {
  const out: Msg[] = [];
  for (let i = next.length - 1; i >= 0; i--) {
    const msg = next[i]!;
    if (msg.id <= prev.top) break;
    out.push(msg);
  }
  return out.reverse();
}

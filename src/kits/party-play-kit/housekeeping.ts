// Tidying up once per app launch (spec 4.17). Sessions are working documents; games keep their own history.
import { COLL, DAY_MS, HANDOFF_RETAIN_DAYS, OUTBOX_RETAIN_DAYS, RETAIN_DAYS, STORY_RETAIN_DAYS } from './config';
import { sessionIdOfEntry } from './ids';
import type { BatchOp, Doc } from './ports';
import { background } from './runtime';
import type { Runtime } from './runtime';
import { isStoredSession, sessionStatus } from './session-logic';
import type { FinishDoc, HandoffResult, MemberId, OutboxDoc, ServerTime, StoredSession, StoryOwed } from './types';

export interface Snapshot {
  sessions: readonly Doc<StoredSession>[];
  entries: readonly Doc<unknown>[];
  finishes: readonly Doc<FinishDoc>[];
  handoffs: readonly Doc<HandoffResult>[];
  storyQueue: readonly Doc<Omit<StoryOwed, 'id'>>[];
  outbox: readonly Doc<OutboxDoc>[];
}

export function planHousekeeping(snap: Snapshot, me: MemberId, now: ServerTime): BatchOp[] {
  const olderThan = (at: number | undefined, days: number): boolean => typeof at === 'number' && now - at > days * DAY_MS;
  const ops: BatchOp[] = [];
  const drop = (coll: string, id: string): void => { ops.push({ op: 'del', coll, id }); };

  const kept = new Set<string>();
  const dropped = new Set<string>();
  for (const d of snap.sessions) {
    const over = isStoredSession(d.data) && ['finished', 'archived'].includes(sessionStatus(d.data, d.updatedAt, now));
    if (over && olderThan(d.updatedAt, RETAIN_DAYS)) {
      dropped.add(d.id);
      drop(COLL.sessions, d.id);
    } else {
      kept.add(d.id);
    }
  }
  for (const d of snap.entries) {
    if (d.createdBy !== me || d.locked) continue;
    const sid = sessionIdOfEntry(d.id, me);
    if (sid === null || kept.has(sid)) continue;
    // A session this phone cannot see may simply not have arrived yet, so an orphan also has to be old by itself.
    if (dropped.has(sid) || olderThan(d.updatedAt, RETAIN_DAYS)) drop(COLL.entries, d.id);
  }
  // Receipts of match and live games stay for good: nothing else stops an old match from being finished twice.
  // A session's receipt goes with the session, never before it: a round still listed can be reopened, and would pay again.
  for (const d of snap.finishes) {
    if (!d.data?.session || kept.has(d.id)) continue;
    if (dropped.has(d.id) || olderThan(d.data.at, RETAIN_DAYS)) drop(COLL.finishes, d.id);
  }
  for (const d of snap.handoffs) if (olderThan(d.data?.at, HANDOFF_RETAIN_DAYS)) drop(COLL.handoffs, d.id);
  for (const d of snap.storyQueue) if (olderThan(d.data?.toldAt, STORY_RETAIN_DAYS)) drop(COLL.storyQueue, d.id);
  for (const d of snap.outbox) if (d.createdBy === me && olderThan(d.createdAt, OUTBOX_RETAIN_DAYS)) drop(COLL.outbox, d.id);
  return ops;
}

const BATCH = 80;

export async function runHousekeeping(rt: Runtime): Promise<number> {
  const { docs } = rt.ports;
  await Promise.all([COLL.sessions, COLL.entries, COLL.finishes, COLL.handoffs, COLL.storyQueue, COLL.outbox].map((c) => docs.load(c)));
  if (!rt.online()) return 0;
  const ops = planHousekeeping({
    sessions: docs.list(COLL.sessions),
    entries: docs.list(COLL.entries),
    finishes: docs.list(COLL.finishes),
    handoffs: docs.list(COLL.handoffs),
    storyQueue: docs.list(COLL.storyQueue),
    outbox: docs.list(COLL.outbox),
  }, rt.me, rt.ports.now());
  for (let i = 0; i < ops.length; i += BATCH) await docs.batch(ops.slice(i, i + BATCH));
  return ops.length;
}

const DELAY_MS = 5000;
let started = false;

/** Called by every provider; does its work once per app launch, a few seconds in, and only when online. */
export function scheduleHousekeeping(rt: Runtime): void {
  if (started) return;
  started = true;
  setTimeout(() => {
    if (rt.online()) background('tidying up', runHousekeeping(rt));
    else started = false; // the next party screen gets another chance
  }, DELAY_MS);
}

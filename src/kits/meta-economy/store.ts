// The only file of the kit that touches the platform: documents (@/core/sdk), the couple's wallet
// (@/core/services) and device preferences. Everything else works on plain values.
import { ConflictError, OfflineError, db, newId, now, session } from '@/core/sdk';
import type { BatchOp, Doc, Json, Member, WriteOpts } from '@/core/sdk';
import { activity, notify, rewards as services } from '@/core/services';
import type { GrantReceipt } from '@/core/services';
import { getPref, setPref } from '@/core/prefs';
import { idPart, serviceKey } from './ids';
import type {
  GrantDoc, Lantern, LedgerEntry, MemberTally, PairDoc, RaftTally, SealDoc, SeenDoc, UnlocksDoc,
} from './types';

export const MODULE_ID = 'meta-economy';

export const COLL = {
  tally: 'meta-economy.tally',
  grants: 'meta-economy.grants',
  pairs: 'meta-economy.pairs',
  unlocks: 'meta-economy.unlocks',
  ledger: 'meta-economy.ledger',
  seals: 'meta-economy.seals',
  lanterns: 'meta-economy.lanterns',
  seen: 'meta-economy.seen',
} as const;
export type Coll = (typeof COLL)[keyof typeof COLL];

interface Shapes {
  [COLL.tally]: MemberTally & RaftTally;
  [COLL.grants]: GrantDoc;
  [COLL.pairs]: PairDoc;
  [COLL.unlocks]: UnlocksDoc;
  [COLL.ledger]: LedgerEntry;
  [COLL.seals]: SealDoc;
  [COLL.lanterns]: Lantern;
  [COLL.seen]: SeenDoc;
}

export const RAFT_DOC = 'raft';

export { newId, now };
export type { Member };

// ----- who and where -----------------------------------------------------------------------------------------

export function me(): Member {
  const current = session.get().me;
  if (!current) throw new Error('rewards need a signed-in session');
  return current;
}
export const meOrNull = (): Member | null => session.get().me;
export const partner = (): Member | null => session.get().partner;
export const members = (): Member[] => session.get().space?.members ?? [];
export const raftCreatedAt = (): number => session.get().space?.createdAt ?? now();
/** Names one person on one Raft: device-local state is kept per person, so signing in as someone else is safe. */
export function sessionKey(): string | null {
  const s = session.get();
  return s.space && s.me ? `${s.space.id}.${s.me.id}` : null;
}
export const onSession = (cb: () => void): (() => void) => session.subscribe(cb);

const DEVICE_PREF = 'meta-economy.device';
/** This install's id. */
export function deviceId(): string {
  let id = getPref<string>(DEVICE_PREF, '');
  if (!id) {
    id = newId();
    setPref(DEVICE_PREF, id);
  }
  return id;
}

let hostOnline: boolean | null = null;
/** The host reports the realtime connection; without a host the browser's own flag decides. */
export function reportOnline(online: boolean | null): void {
  hostOnline = online;
}
export function isOnline(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  return hostOnline !== false;
}

// ----- documents ---------------------------------------------------------------------------------------------

const LOAD_LIMIT_MS = 3000;

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Resolves with the task's value, or with 'late' when it takes longer than `ms`. The task itself carries on. */
export async function within<T>(task: Promise<T>, ms: number): Promise<T | 'late'> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<'late'>((resolve) => {
        timer = setTimeout(() => resolve('late'), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function loadQuietly(coll: string): Promise<void> {
  await within(db.load(coll).catch(() => undefined), LOAD_LIMIT_MS);
}

let readyFor: string | null = null;
let readyTask: Promise<void> | null = null;
let readyDone = false;

/** Every collection of the kit, and the wallet, is in the local cache (and fresh, when the Raft answers in time). */
export function ready(): Promise<void> {
  const key = sessionKey();
  if (readyTask && readyFor === key) return readyTask;
  readyFor = key;
  readyDone = false;
  const task = Promise.all([...Object.values(COLL), 'core.wallet'].map(loadQuietly)).then(() => {
    if (readyTask === task) readyDone = true;
  });
  readyTask = task;
  return task;
}
export const isReady = (): boolean => readyDone && readyFor === sessionKey();

export function getDoc<C extends Coll>(coll: C, id: string): Doc<Shapes[C]> | undefined {
  return db.get<Shapes[C]>(coll, id);
}
export function get<C extends Coll>(coll: C, id: string): Shapes[C] | undefined {
  return db.get<Shapes[C]>(coll, id)?.data ?? undefined;
}
export function list<C extends Coll>(coll: C): Doc<Shapes[C]>[] {
  return db.list<Shapes[C]>(coll);
}
export const subscribe = (coll: Coll, cb: () => void): (() => void) => db.subscribe(coll, cb);

const json = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json;

export const op = {
  set: (coll: Coll, id: string, data: unknown, opts?: WriteOpts): BatchOp => ({ op: 'set', coll, id, data: json(data), ...(opts ? { opts } : {}) }),
  merge: (coll: Coll, id: string, patch: unknown, opts?: WriteOpts): BatchOp => ({ op: 'merge', coll, id, patch: json(patch), ...(opts ? { opts } : {}) }),
  inc: (coll: Coll, id: string, field: string, by: number): BatchOp => ({ op: 'inc', coll, id, field, by }),
  del: (coll: Coll, id: string): BatchOp => ({ op: 'del', coll, id }),
};

/** A plain, offline-safe write: shown at once, delivered later. */
export function write(ops: BatchOp[]): Promise<void> {
  return ops.length ? db.batch(ops) : Promise.resolve();
}

/** A write only the server can grant: 'ok', 'conflict' (the cache now holds the winner) or 'offline'. */
export async function claim(ops: BatchOp[]): Promise<'ok' | 'conflict' | 'offline'> {
  try {
    await db.batch(ops);
    return 'ok';
  } catch (error) {
    if (error instanceof ConflictError) return 'conflict';
    if (error instanceof OfflineError) return 'offline';
    throw error;
  }
}

/** The document once this phone's own writes to it are confirmed, so its revision can be used for a claim. */
export async function confirmed<C extends Coll>(coll: C, id: string): Promise<Doc<Shapes[C]> | undefined | 'offline'> {
  const giveUpAt = Date.now() + 5000;
  for (;;) {
    const doc = getDoc(coll, id);
    if (!doc?.pending) return doc;
    const left = giveUpAt - Date.now();
    if (left <= 0 || !isOnline()) return 'offline';
    await within(db.flush().catch(() => undefined), Math.min(left, 500));
  }
}

const ASK_LIMIT_MS = 4000;
/** Ask the server for whatever this phone has missed in a collection. False: no answer. */
async function asked(coll: string): Promise<boolean> {
  return (await within(db.refresh(coll).catch(() => false), ASK_LIMIT_MS)) === true;
}

/**
 * Compare-and-set on one document: `change` returns the patch, or null when it no longer applies. A claim whose answer
 * got lost may still have been granted, so then the server is asked again, and `landed` recognises our own change.
 */
export async function casMerge<C extends Coll>(
  coll: C,
  id: string,
  change: (current: Shapes[C]) => Partial<Shapes[C]> | null,
  landed: (current: Shapes[C]) => boolean,
): Promise<'ok' | 'refused' | 'offline'> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const doc = await confirmed(coll, id);
    if (doc === 'offline') return 'offline';
    if (!doc?.data) return 'refused';
    const patch = change(doc.data);
    if (!patch) return 'refused';
    const result = await claim([op.merge(coll, id, patch, { ifRev: doc.rev })]);
    if (result === 'ok') return 'ok';
    if (result === 'offline') {
      await asked(coll);
      const now = getDoc(coll, id);
      return now?.data && !now.pending && landed(now.data) ? 'ok' : 'offline';
    }
    await wait(40 * (attempt + 1));
  }
  return 'offline';
}

export const seenId = (memberId: string): string => idPart(memberId);

let neverSeen: string | null = null;
/**
 * Do we know what I have already looked at? True with my pointers in hand, and once the server has said that there are
 * none. On a new phone with a slow connection neither is so for a while, and old news must not pass for new.
 */
export const knowsSeen = (): boolean => {
  const member = meOrNull();
  return Boolean(member) && (Boolean(get(COLL.seen, seenId(member!.id))) || neverSeen === sessionKey());
};
/** Find out. False: no answer, ask again later. */
export async function learnSeen(): Promise<boolean> {
  if (knowsSeen()) return true;
  const key = sessionKey();
  if (key && (await asked(COLL.seen)) && key === sessionKey()) neverSeen = key;
  return knowsSeen();
}
/**
 * My private pointers. Created private, so the partner never learns what I have or have not looked at. Never rejects:
 * callers do not wait for it, and when someone signs out half-way there is nobody left to remember it for.
 */
export async function markSeen(patch: Record<string, unknown>): Promise<void> {
  const member = meOrNull();
  if (!member) return;
  try {
    await write([op.merge(COLL.seen, seenId(member.id), patch, { private: true })]);
  } catch (error) {
    if (meOrNull()) console.warn('[rewards] a pointer was not saved; the same news may show again', error);
  }
}

// ----- the wallet: one per couple, owned by the platform services ---------------------------------------------

export interface Payment {
  moduleId: string;
  reason: string;
  shells: number;
  pearls: number;
  bondXp: number;
}

/**
 * Brings in what the wallet service has paid already. A freshly opened page has not read it, and would show a repeated
 * payment on top of the first one until the server refuses it. Call this before paying something again. False: no answer.
 */
export const learnPayments = (): Promise<boolean> => asked('core.grants');

/**
 * Pay exactly once per key, whichever phone gets there first and however often it is asked. Made offline, the service
 * holds it (`queued`) and pays on reconnect. `uncapped` because this kit has already applied its own daily limits.
 */
export function payOnce(p: Payment, what: string): Promise<GrantReceipt> {
  return services.grant({
    feature: p.moduleId, reason: p.reason, shells: p.shells, pearls: p.pearls, xp: p.bondXp, key: serviceKey(what), uncapped: true,
  });
}

/**
 * 'paid', 'short' (the purse holds less), 'busy' (the purse kept changing: nothing was taken) or 'offline' (no
 * answer: the money may or may not have left). `what` names the purchase: the service takes its price once, however
 * often it is asked, so asking again after 'offline' is safe.
 */
export async function takeFromPurse(
  p: { moduleId: string; reason: string; currency: 'shells' | 'pearls'; amount: number }, what: string,
): Promise<'paid' | 'short' | 'busy' | 'offline'> {
  try {
    const paid = await services.spend({ feature: p.moduleId, reason: p.reason, [p.currency]: p.amount, key: serviceKey(what) });
    return paid ? 'paid' : 'short';
  } catch (error) {
    if (error instanceof ConflictError) return 'busy';
    if (error instanceof OfflineError) return 'offline';
    throw error;
  }
}

export const purse = (): { shells: number; pearls: number; xp: number } => services.wallet();
export const purseBusy = (): boolean => services.busy();
export const flushPurse = (): Promise<void> => services.flush();

export { activity as serviceFeed, notify as serviceNotify };

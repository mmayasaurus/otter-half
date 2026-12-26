// Sealed compare (spec 4.3): both play in their own time, the curtain lifts on both results at once.
//
// casual  one shared document per partner with an obfuscated blob; the kit simply does not hand the partner's
//         result out until I have submitted or the round has closed. An honour system, not a secret.
// strict  platform sealed documents: the server keeps the content from the other phone until both exist.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ConflictError, OfflineError, useCollection, useConnection, useSession } from '@/core/sdk';
import type { Doc, WriteOpts } from '@/core/sdk';
import { usePref } from '@/core/prefs';
import { FRESH_WINDOW_MS, ROUND_ID_MAX, SEALED_MAX_BYTES } from './config';
import { fnv1a32, fromBase64Url, toBase64Url, utf8, xorshiftMask } from './hash';
import { useClockAt, useLatest } from './hooks';
import { cached, realIO, type DuoIO } from './io';
import { LEDGER_PREF, NO_KEYS, seenKey } from './ledger';
import { clearMyNotice, sendNotice } from './notices';
import {
  DuoError, type JsonLike, type MemberId, type SealedHandle, type SealedOpts, type SealedPhase, type SealedRound,
  type Sealing,
} from './types';
import { checkBytes, checkId, isRecord, warnDev } from './validate';

// ---- blob codec -----------------------------------------------------------------------------------------------------

export function sealBlob(value: JsonLike, salt: string): string {
  return toBase64Url(xorshiftMask(utf8(JSON.stringify(value)), fnv1a32(salt)));
}

export function openBlob<T>(blob: string, salt: string): T | null {
  const bytes = typeof blob === 'string' ? fromBase64Url(blob) : null;
  if (!bytes || bytes.length === 0) return null;
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(xorshiftMask(bytes, fnv1a32(salt)))) as T;
  } catch {
    return null;
  }
}

// ---- phase ----------------------------------------------------------------------------------------------------------

export function sealedPhase(i: {
  myDone: boolean; theirDone: boolean; theirsReadable: boolean; closed: boolean; seen: boolean;
}): SealedPhase {
  if (i.myDone && i.theirDone) return !i.theirsReadable ? 'opening' : i.seen ? 'seen' : 'ready';
  if (i.closed) return 'closed';
  if (i.myDone) return 'waiting';
  return i.theirDone ? 'partner-in' : 'idle';
}

// ---- documents --------------------------------------------------------------------------------------------------------

export const sealedColl = (moduleId: string): string => `${checkId(moduleId, 'module id')}.sealed`;
export const resultId = (roundId: string, memberId: MemberId): string => `r.${roundId}.${memberId}`;
export const closeId = (roundId: string): string => `c.${roundId}`;
const saltOf = (moduleId: string, roundId: string, by: MemberId): string => `${moduleId}|${roundId}|${by}`;

type Slot<R> =
  | { kind: 'none' }
  | { kind: 'pass' }
  | { kind: 'locked'; at: number }                                 // a result I may not read yet
  | { kind: 'result'; sealing: Sealing; at: number; value: R };

/** What one partner's document says. Anything unreadable counts as absent (spec: corrupt or foreign data). */
function readSlot<R>(doc: Doc<unknown> | undefined, moduleId: string, roundId: string, by: MemberId): Slot<R> {
  if (!doc) return { kind: 'none' };
  // The server only hides strict documents, and a pass is written after the other result, so it is never locked.
  if (doc.locked) return { kind: 'locked', at: doc.createdAt };
  const d = doc.data;
  if (isRecord(d) && d.v === 1 && d.round === roundId && d.by === by) {
    const at = typeof d.at === 'number' ? d.at : doc.createdAt;
    if (d.pass === true) return { kind: 'pass' };
    if (d.sealing === 'strict' && d.result !== undefined) return { kind: 'result', sealing: 'strict', at, value: d.result as R };
    if (d.sealing === 'casual' && typeof d.blob === 'string') {
      const value = openBlob<R>(d.blob, saltOf(moduleId, roundId, by));
      if (value !== null) return { kind: 'result', sealing: 'casual', at, value };
    }
  }
  warnDev(`ignored an unreadable sealed result ${doc.coll}/${doc.id}`);
  return { kind: 'none' };
}

export interface RoundDocs {
  mine: Doc<unknown> | undefined;
  theirs: Doc<unknown> | undefined;
  marker: Doc<unknown> | undefined;
}

export function buildRound<R>(i: {
  moduleId: string; roundId: string; sealing: Sealing; closesAt?: number;
  meId: MemberId; partnerId: MemberId | null; docs: RoundDocs; at: number; seen: boolean; loading: boolean;
}): SealedRound<R> {
  const mine = readSlot<R>(i.docs.mine, i.moduleId, i.roundId, i.meId);
  const theirs: Slot<R> = i.partnerId ? readSlot<R>(i.docs.theirs, i.moduleId, i.roundId, i.partnerId) : { kind: 'none' };
  const closed = (i.closesAt !== undefined && i.at >= i.closesAt) || i.docs.marker !== undefined;
  const myDone = mine.kind === 'result';
  const theirDone = theirs.kind === 'result' || theirs.kind === 'locked';
  const readable = theirs.kind === 'result' && (theirs.sealing === 'strict' || myDone || closed);
  const mineAt = mine.kind === 'result' ? mine.at : null;
  const theirsAt = theirs.kind === 'result' || theirs.kind === 'locked' ? theirs.at : null;
  const stale = mineAt !== null && theirsAt !== null && i.at - Math.max(mineAt, theirsAt) > FRESH_WINDOW_MS;
  return {
    id: i.roundId,
    sealing: i.sealing,
    loading: i.loading,
    phase: sealedPhase({ myDone, theirDone, theirsReadable: readable, closed, seen: i.seen || stale }),
    mine: mine.kind === 'result' ? mine.value : null,
    theirs: readable && theirs.kind === 'result' ? theirs.value : null,
    myDone,
    theirDone,
    revealed: readable,
    closed,
    mineAt,
    theirsAt,
  };
}

/** The round as this phone sees it now, from the local cache. */
export function readRound<R>(io: DuoIO, moduleId: string, roundId: string, opts: SealedOpts = {}): SealedRound<R> {
  const coll = sealedColl(moduleId);
  const partnerId = io.partner?.id ?? null;
  return buildRound<R>({
    moduleId, roundId, sealing: opts.sealing ?? 'casual', closesAt: opts.closesAt,
    meId: io.me.id, partnerId, at: io.now(), loading: io.db.isLoading(coll),
    seen: io.ledger.has(seenKey(moduleId, roundId)),
    docs: {
      mine: io.db.get(coll, resultId(roundId, io.me.id)),
      theirs: partnerId ? io.db.get(coll, resultId(roundId, partnerId)) : undefined,
      marker: io.db.get(coll, closeId(roundId)),
    },
  });
}

/** When both results of a round were in, as far as this phone knows; null when they are not, or were never sealed. */
export function completedAt(io: DuoIO, moduleId: string, roundId: string): number | null {
  const { mineAt, theirsAt } = readRound(io, moduleId, roundId);
  return mineAt !== null && theirsAt !== null ? Math.max(mineAt, theirsAt) : null;
}

// ---- actions ----------------------------------------------------------------------------------------------------------

function writeResult(io: DuoIO, moduleId: string, roundId: string, sealing: Sealing, body: { result: JsonLike } | { pass: true }): Promise<unknown> {
  const by = io.me.id;
  const head = { v: 1, round: roundId, by, at: io.now(), sealing };
  const data = sealing === 'casual' && 'result' in body
    ? { ...head, blob: sealBlob(body.result, saltOf(moduleId, roundId, by)) }
    : { ...head, ...body };
  const opts: WriteOpts | undefined = sealing === 'strict' ? { sealed: roundId } : undefined;
  if (opts && 'pass' in body) opts.ifRev = 0; // a pass must never take the place of a result
  return io.db.set(sealedColl(moduleId), resultId(roundId, by), data, opts);
}

/**
 * The second finisher writes the way the first one did. If two builds disagreed, a strict result would otherwise
 * wait for ever for a strict partner. Nothing leaks: the other result already exists.
 */
function sealingFor(io: DuoIO, moduleId: string, roundId: string, opts: SealedOpts): Sealing {
  const theirs = io.partner && io.db.get<unknown>(sealedColl(moduleId), resultId(roundId, io.partner.id));
  if (theirs?.locked) return 'strict';
  if (theirs && isRecord(theirs.data) && theirs.data.sealing === 'casual') return 'casual';
  return opts.sealing ?? 'casual';
}

export async function submitCore<R extends JsonLike>(
  io: DuoIO, moduleId: string, roundId: string, result: R, opts: SealedOpts = {},
): Promise<{ completedPair: boolean }> {
  const coll = sealedColl(moduleId);
  checkId(roundId, 'round id', ROUND_ID_MAX);
  checkBytes(result, 'The sealed result', SEALED_MAX_BYTES);
  await cached(io, coll);
  const round = readRound<R>(io, moduleId, roundId, opts);
  if (round.closed && !(round.myDone && round.theirDone)) throw new DuoError('closed', 'This round has closed');
  if (round.myDone) throw new DuoError('already-submitted', 'There is already a result of mine in this round');
  // From here to the write nothing waits, so a double tap cannot submit twice.
  const written = writeResult(io, moduleId, roundId, sealingFor(io, moduleId, roundId, opts), { result });
  const completedPair = round.theirDone;
  await written;
  if (completedPair) await sendNotice(io, moduleId, 'reveal', roundId, opts.notify);
  return { completedPair };
}

export async function forceRevealCore(io: DuoIO, moduleId: string, roundId: string): Promise<void> {
  const coll = sealedColl(moduleId);
  checkId(roundId, 'round id', ROUND_ID_MAX);
  await cached(io, coll);
  if (io.db.get(coll, closeId(roundId))) return;
  await io.db.set(coll, closeId(roundId), { v: 1, by: io.me.id, at: io.now() });
}

export async function markSeenCore(io: DuoIO, moduleId: string, roundId: string): Promise<void> {
  io.ledger.add(seenKey(moduleId, roundId));
  await clearMyNotice(io, moduleId, 'reveal', roundId);
}

/**
 * A strict round closed with only the partner's result: my phone writes a pass, which completes the seal pair
 * and lets the server open their result for both of us. A pass is not a result of mine. It needs the server, which is
 * the only one to know whether another device of mine has played after all.
 */
export function passIsDue(round: SealedRound<unknown>, mineExists: boolean): boolean {
  return round.closed && !mineExists && round.theirDone && !round.revealed;
}

export async function passCore(io: DuoIO, moduleId: string, roundId: string, opts: SealedOpts = {}): Promise<boolean> {
  const coll = sealedColl(moduleId);
  await io.db.load(coll);
  const mine = io.db.get(coll, resultId(roundId, io.me.id));
  if (!passIsDue(readRound(io, moduleId, roundId, opts), mine !== undefined)) return false;
  try {
    await writeResult(io, moduleId, roundId, 'strict', { pass: true });
  } catch (err) {
    if (err instanceof ConflictError) return false; // another device of mine has played: its result stands
    throw err;
  }
  return true;
}

// ---- hook -------------------------------------------------------------------------------------------------------------

export function useSealedRound<R extends JsonLike>(moduleId: string, roundId: string, opts: SealedOpts = {}): SealedHandle<R> {
  const { sealing = 'casual', closesAt } = opts;
  const { me, partner } = useSession();
  const { online } = useConnection();
  const { docs, loading } = useCollection<unknown>(sealedColl(moduleId));
  const [keys] = usePref<string[]>(LEDGER_PREF, NO_KEYS);
  const seen = keys.includes(seenKey(moduleId, roundId));
  const latestOpts = useLatest(opts);
  const meId = me?.id ?? '';
  const partnerId = partner?.id ?? null;

  const mine = useMemo(() => docs.find((d) => d.id === resultId(roundId, meId)), [docs, roundId, meId]);
  const theirs = useMemo(() => (partnerId ? docs.find((d) => d.id === resultId(roundId, partnerId)) : undefined), [docs, roundId, partnerId]);
  const marker = useMemo(() => docs.find((d) => d.id === closeId(roundId)), [docs, roundId]);

  // Two moments on the clock change what is shown: closing time, and a pair growing too old for its curtain.
  const at = useClockAt((t) => (closesAt !== undefined && closesAt > t ? closesAt : null));
  const isPast = closesAt !== undefined && at >= closesAt;
  const hour = Math.floor(at / 3_600_000);

  const round = useMemo(
    () => buildRound<R>({
      moduleId, roundId, sealing, closesAt: isPast ? 0 : undefined, meId, partnerId,
      docs: { mine, theirs, marker }, at: hour * 3_600_000, seen, loading,
    }),
    [moduleId, roundId, sealing, isPast, meId, partnerId, mine, theirs, marker, hour, seen, loading],
  );

  const passDue = !loading && meId !== '' && passIsDue(round, mine !== undefined);
  // One try per round and connection: a refused pass is rolled back, which would make it due again at once.
  const tried = useRef('');
  useEffect(() => {
    if (!online) tried.current = '';
    const id = `${moduleId}|${roundId}`;
    if (!online || !passDue || tried.current === id) return;
    tried.current = id;
    passCore(realIO(), moduleId, roundId, latestOpts.current).catch((err: unknown) => {
      if (!(err instanceof OfflineError)) warnDev('could not open a closed round', err);
    });
  }, [passDue, online, moduleId, roundId, latestOpts]);

  const submit = useCallback((result: R) => submitCore(realIO(), moduleId, roundId, result, latestOpts.current), [moduleId, roundId, latestOpts]);
  const forceReveal = useCallback(() => forceRevealCore(realIO(), moduleId, roundId), [moduleId, roundId]);
  const markSeen = useCallback(() => {
    markSeenCore(realIO(), moduleId, roundId).catch((err: unknown) => warnDev('markSeen failed', err));
  }, [moduleId, roundId]);

  return useMemo(() => ({ round, submit, forceReveal, markSeen }), [round, submit, forceReveal, markSeen]);
}

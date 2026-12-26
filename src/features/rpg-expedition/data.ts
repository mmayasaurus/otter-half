// Everything this module writes. Each effect that either phone may notice is claimed first and done second, so it happens
// once; a phone that closes in between loses at most a Tether pip, and never anything a player owns.
import { ConflictError, OfflineError } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import type { Id, MemberId, YarnEntry } from '@/kits/rpg-engine';
import { COLLECTIONS, RpgError, isTogether, migrate } from '@/kits/rpg-save';
import type {
  CollectionKey, ExpeditionDoc, GrantReceipt, OpenNodeResult, ReceiptDoc, RpgApi, RpgLinks, RpgMomentsApi, RunDoc,
} from '@/kits/rpg-save';
import { newestDone, runsOf } from './logic/adapt';
import type { CacheView } from './logic/adapt';
import type { Basket } from './logic/cache';
import { digestOf } from './logic/digest';
import { followKey, forkFrom, forkOutcome } from './logic/flow';
import type { ForkOutcome, Pending, Picks } from './logic/flow';
import { diffKit } from './logic/kitlog';
import { nodeOf } from './logic/map';
import { boughtBy, bundleOf, buyKey, leftOf, soldOf } from './logic/stall';
import { addSupplies, packCounts, putBack, spentBuffs, total, unpack, takeOne } from './logic/supplies';
import type { BuffLike, Counts } from './logic/supplies';
import { COLL, V, tripOf } from './logic/types';
import type { CacheDoc, KitLogDoc, StallDoc, StallGood, TripDoc, WaymarkDoc } from './logic/types';
import { PER_AUTHOR, cleanText, waymarkId } from './logic/waymarks';
import { say } from './strings';

export const MODULE = 'rpg-expedition';
const DAY = 86_400_000;

/** The part of `db` this file uses. */
export interface Db {
  get<T>(coll: string, id: string): Doc<T> | undefined;
  list<T>(coll: string): Doc<T>[];
  isLoading(coll: string): boolean;
  set<T>(coll: string, id: string, data: T, opts?: { ifRev?: number }): Promise<unknown>;
  merge(coll: string, id: string, patch: unknown): Promise<unknown>;
  del(coll: string, id: string): Promise<void>;
  /** Read, change, compare-and-set. `undefined` from `fn` leaves the document alone. */
  update<T>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined): Promise<unknown>;
}
export interface Deps {
  db: Db; rpg: RpgApi; moments: RpgMomentsApi; links: RpgLinks;
  now(): number; online(): boolean;
  me: MemberId; partner: MemberId | null;
  /** Members with a Tender, seat a first. */
  seats: { a: MemberId; b: MemberId | null };
  buffOf(id: Id): BuffLike | undefined;
}

// ------------------------------------------------------------------------------------------------ reading the kit's documents

function read<T>(d: Pick<Deps, 'db'>, key: CollectionKey, id: string): T | undefined {
  const doc = d.db.get(COLLECTIONS[key], id);
  return doc ? migrate<T>(key, doc.data) : undefined;
}
const all = <T>(d: Pick<Deps, 'db'>, key: CollectionKey): T[] => d.db.list(COLLECTIONS[key]).map((s) => migrate<T>(key, s.data));

export const expeditionIn = (d: Pick<Deps, 'db'>, id: string): ExpeditionDoc | undefined => read<ExpeditionDoc>(d, 'expeditions', id);
export const runIn = (d: Pick<Deps, 'db'>, id: string): RunDoc | undefined => read<RunDoc>(d, 'runs', id);
export const receiptOf = (d: Pick<Deps, 'db'>, runId: string): GrantReceipt | undefined => read<ReceiptDoc>(d, 'receipts', `run.${runId}`)?.receipt;
export const tripIn = (d: Pick<Deps, 'db'>, id: string): TripDoc => tripOf(id, d.db.get<TripDoc>(COLL.trips, id)?.data);
/** Whether everything a digest is made of has been read on this phone. */
export const settledIn = (d: Pick<Deps, 'db'>): boolean =>
  !(['expeditions', 'runs', 'receipts', 'items', 'yarn', 'campaign'] as const).some((k) => d.db.isLoading(COLLECTIONS[k])) && !d.db.isLoading(COLL.trips);

const offline = (err: unknown): boolean => err instanceof OfflineError || (err instanceof RpgError && err.reason === 'offline');
const writable = (v: number | undefined): boolean => (v ?? V) <= V;

// ------------------------------------------------------------------------------------------------ the trip document

const mergeTrip = (d: Deps, expId: string, patch: Partial<Record<keyof TripDoc, unknown>>): Promise<unknown> =>
  (writable(tripIn(d, expId).v) ? d.db.merge(COLL.trips, expId, { v: V, id: expId, ...patch }) : Promise.resolve());

/**
 * True for the one phone whose write added the key. False when it was there, or when there is no signal: then nothing
 * happened and the next look tries again.
 */
export async function claim(d: Deps, expId: string, key: string, also?: (t: TripDoc) => Partial<TripDoc>): Promise<boolean> {
  if (!d.online()) return false;
  let won = false;
  try {
    await d.db.update<TripDoc>(COLL.trips, expId, (cur) => {
      const trip = tripOf(expId, cur);
      won = writable(trip.v) && !trip.claims[key];
      const more = won ? also?.(trip) : undefined;
      return won ? { ...trip, ...more, claims: { ...trip.claims, ...more?.claims, [key]: 1 } } : undefined;
    });
    return won;
  } catch (err) {
    if (err instanceof OfflineError || err instanceof ConflictError) return false;
    throw err;
  }
}

export const markBriefed = (d: Deps, expId: string): Promise<unknown> => mergeTrip(d, expId, { briefed: { [d.me]: d.now() } });
export const markRead = async (d: Deps, expId: string): Promise<void> => {
  if (!tripIn(d, expId).read[d.me]) await mergeTrip(d, expId, { read: { [d.me]: d.now() } });
};
export async function keepSeen(d: Deps, expId: string, row: number): Promise<void> {
  if (row > tripIn(d, expId).seenTo) await mergeTrip(d, expId, { seenTo: row });
}

// ------------------------------------------------------------------------------------------------ forks

/** What two picks decided about the stop that is open, or null when there is nothing to tell. */
export function outcomeNow(d: Pick<Deps, 'me' | 'partner'>, e: ExpeditionDoc, picks: Picks): ForkOutcome | null {
  return e.openNodeId ? forkOutcome(picks, nodeOf(e.map, e.openNodeId), forkFrom(e).length, d.me, d.partner) : null;
}

/** Pays the In Sync bonus once, or writes down whose pick won: the seals are gone when the digest is made. */
export async function settleFork(d: Deps, expId: string, picks: Picks): Promise<ForkOutcome | null> {
  const e = expeditionIn(d, expId);
  const out = e ? outcomeNow(d, e, picks) : null;
  if (!e || !out) return null;
  const { claims } = tripIn(d, expId);
  if (out.k === 'split') {
    const key = `split.${out.row}.${out.winner === d.seats.a ? 'a' : 'b'}`;
    if (!claims[key]) await claim(d, expId, key);
    return out;
  }
  const key = `sync.${out.row}`;
  // `full.<row>`: there was no room for another pip, and the reveal says so on both phones
  if (claims[key] || !(await claim(d, expId, key, () => (e.tether >= 5 ? { claims: { [`full.${out.row}`]: 1 } } : {})))) return out;
  const run = e.openRunId ? runIn(d, e.openRunId) : undefined;
  // a fight takes the Tether along when it starts: from then on the pip would be lost anyway
  if (!run?.battle) {
    try {
      await d.rpg.patchExpedition(expId, (now) => (now.tether >= 5 ? null : { tether: now.tether + 1 }));
    } catch (err) {
      if (!(err instanceof RpgError)) throw err;
    }
  }
  d.moments.bump('rpg.insync');
  await d.moments.jointAct(`route.${expId}.${out.row}`, MODULE);
  return out;
}

// ------------------------------------------------------------------------------------------------ after a stop

/** The one charge of a buff goes with the first stop it helped. Always claimed, so help used later is never taken for it. */
export async function settleBuffs(d: Deps, expId: string): Promise<void> {
  const e = expeditionIn(d, expId);
  const run = newestDone(runsOf(all<RunDoc>(d, 'runs'), expId));
  const result = run?.outcome?.result;
  if (!e || e.status !== 'active' || !run || !result || result === 'regroup' || result === 'withdrew') return;
  if (tripIn(d, expId).claims[`buff.${run.id}`] || !(await claim(d, expId, `buff.${run.id}`))) return;
  const rolled = all<YarnEntry>(d, 'yarn').some((y) => y.data.runId === run.id && y.data.band !== undefined);
  const spent = spentBuffs(e.buffs, { kind: run.kind, result, rolled }, d.buffOf);
  if (spent.length) await d.rpg.patchExpedition(expId, (now) => ({ buffs: now.buffs.filter((b) => !spent.includes(b)) }));
}

/** The newest finished run, when it ended back at the Kettle and nothing has been opened since. */
export function regroupedRun(d: Pick<Deps, 'db'>, e: ExpeditionDoc): RunDoc | undefined {
  const run = e.status === 'active' && !e.openRunId ? newestDone(runsOf(all<RunDoc>(d, 'runs'), e.id)) : undefined;
  return run?.outcome?.result === 'regroup' ? run : undefined;
}
/** Walking back to the map after a regroup costs the supplies aboard, once. True when there were some to lose. */
export async function settleRegroup(d: Deps, expId: string): Promise<boolean> {
  const e = expeditionIn(d, expId);
  const run = e && regroupedRun(d, e);
  if (!run || tripIn(d, expId).claims[`regroup.${run.id}`]) return false;
  const some = total(e.supplies) > 0;
  if (!(await claim(d, expId, `regroup.${run.id}`, () => (some ? { claims: { [`tide.${run.id}`]: 1 } } : {}))) || !some) return false;
  await d.rpg.patchExpedition(expId, () => ({ supplies: {} }));
  return true;
}

const feedLine = (chapterTitle: string, e: ExpeditionDoc, syncs: number): string =>
  (syncs > 0 ? say('feed.sync', { n: e.index + 1, title: chapterTitle, total: syncs }, { maxLen: 40 }) : say('feed.plain', { n: e.index + 1, title: chapterTitle }, { maxLen: 40 }));

/** Stores the story of a finished expedition, and lets the phone that stored it tell the Raft. */
export async function settleDigest(d: Deps, expId: string, chapterTitle: string | undefined): Promise<boolean> {
  const e = expeditionIn(d, expId);
  if (!e || e.status !== 'done' || !settledIn(d) || tripIn(d, expId).digest) return false;
  const won = await claim(d, expId, 'digest', (trip) => ({ digest: liveDigest(d, e, trip) }));
  const finale = nodeOf(e.map, e.map.finale);
  if (won && chapterTitle && e.kind !== 'far' && finale?.kind !== 'snarl') {
    const syncs = Object.keys(tripIn(d, expId).claims).filter((k) => k.startsWith('sync.')).length;
    await d.moments.post('expedition-done', feedLine(chapterTitle, e, syncs), { weight: 1, dedupeKey: `exp.${expId}`, link: `${d.links.expedition(expId)}/summary` });
  }
  return won;
}
export const liveDigest = (d: Pick<Deps, 'db' | 'seats'>, exp: ExpeditionDoc, trip: TripDoc): ReturnType<typeof digestOf> => digestOf({
  exp, trip, runs: all<RunDoc>(d, 'runs'), receiptOf: (id) => receiptOf(d, id),
  itemOf: (uid) => read(d, 'items', uid), yarn: all<YarnEntry>(d, 'yarn'), waymarks: marksIn(d, exp.id), seats: d.seats,
});

/** Everything that follows a stop, in order. `arriving`: the map was just opened, which is what the tide charges for. */
export async function settleTrip(d: Deps, expId: string, o: { picks: Picks; arriving: boolean; chapterTitle?: string }): Promise<{ tide: boolean }> {
  if (!d.online()) return { tide: false };
  try {
    await settleFork(d, expId, o.picks);
    await settleBuffs(d, expId);
    const tide = o.arriving && await settleRegroup(d, expId);
    await resumePacking(d, expId);
    await settleDigest(d, expId, o.chapterTitle);
    await bringHome(d, expId);
    return { tide };
  } catch (err) {
    // the signal went, or the other phone moved on: the next look picks it up
    if (offline(err) || (err instanceof RpgError && err.reason === 'stale')) return { tide: false };
    throw err;
  }
}

// ------------------------------------------------------------------------------------------------ pockets and supplies

const packKey = (expId: string, me: MemberId): string => `pack.${expId}.${me}`;
const mayPack = (e: ExpeditionDoc | undefined): e is ExpeditionDoc => Boolean(e && e.status === 'active' && e.openNodeId !== e.map.finale);

export type PackResult = 'aboard' | 'empty' | 'waits' | 'short' | 'closed';
/** Loads my pockets, once per expedition. Without a signal it leaves a note, and the next look with one finishes the job. */
export async function packPockets(d: Deps, expId: string, slots: readonly (Id | null)[], stock: Counts): Promise<PackResult> {
  const mine = tripIn(d, expId).packed[d.me];
  if (mine && total(mine.counts) > 0) return resumePacking(d, expId);
  if (!mayPack(expeditionIn(d, expId))) return 'closed';
  const counts = packCounts(slots, stock);
  const empty = total(counts) === 0;
  await mergeTrip(d, expId, { packed: { [d.me]: { counts, state: empty ? 'aboard' : 'loading' } } });
  return empty ? 'empty' : resumePacking(d, expId);
}
/** "Set off" loads the pockets and opens the map, and the map resumes whatever is unfinished: both get the same load. */
const loading = new Map<string, Promise<PackResult>>();
export function resumePacking(d: Deps, expId: string): Promise<PackResult> {
  const key = packKey(expId, d.me);
  const running = loading.get(key);
  if (running) return running;
  const load = loadPockets(d, expId).finally(() => loading.delete(key));
  loading.set(key, load);
  return load;
}
async function loadPockets(d: Deps, expId: string): Promise<PackResult> {
  const mine = tripIn(d, expId).packed[d.me];
  if (!mine || total(mine.counts) === 0) return 'empty';
  if (mine.state === 'aboard') return 'aboard';
  if (!d.online()) return 'waits';
  if (!mayPack(expeditionIn(d, expId))) return 'closed';
  try {
    if (!(await d.rpg.spendMaterials(mine.counts, packKey(expId, d.me)))) {
      await mergeTrip(d, expId, { packed: { [d.me]: null } });
      return 'short';
    }
    await d.rpg.patchExpedition(expId, (e) => ({ supplies: addSupplies(e.supplies, mine.counts) }));
  } catch (err) {
    if (offline(err)) return 'waits';
    throw err;
  }
  await mergeTrip(d, expId, { packed: { [d.me]: { state: 'aboard' } } });
  return 'aboard';
}

/** Turns one supply into help for the next stop. False when that is not possible right now. */
export async function readySupply(d: Deps, expId: string, id: Id, buffId: Id): Promise<boolean> {
  await settleBuffs(d, expId); // so that this one is not taken for help the last stop already used
  let done = false;
  await d.rpg.patchExpedition(expId, (e) => { const p = takeOne(e, id, buffId); done = p !== null; return p; });
  return done;
}
export async function returnSupply(d: Deps, expId: string, id: Id, buffId: Id): Promise<boolean> {
  let done = false;
  await d.rpg.patchExpedition(expId, (e) => { const p = putBack(e, id, buffId); done = p !== null; return p; });
  return done;
}

/** My share of what was left at the end. */
export function leftoversOf(d: Pick<Deps, 'me' | 'seats'>, e: ExpeditionDoc, trip: TripDoc): Counts {
  const seats = [d.seats.a, d.seats.b].filter((m): m is MemberId => m !== null);
  return unpack(trip.packed, e.supplies, seats)[d.me] ?? {};
}
export async function bringHome(d: Deps, expId: string): Promise<void> {
  const e = expeditionIn(d, expId);
  if (!e || e.status === 'active' || !settledIn(d)) return;
  const trip = tripIn(d, expId);
  const key = `unpack.${expId}.${d.me}`;
  if (read(d, 'receipts', `grant.${key}`)) return;
  let mine = leftoversOf(d, e, trip);
  // paid for, and the chart was rolled up before it got aboard
  const packed = trip.packed[d.me];
  if (packed?.state === 'loading' && read(d, 'receipts', `spend.${packKey(expId, d.me)}`)) mine = addSupplies(mine, packed.counts);
  if (total(mine) > 0) await d.rpg.grant({ mats: mine }, key, { to: d.me });
}

// ------------------------------------------------------------------------------------------------ opening things

/** The only way a stop is opened. `picks` is asked again until the seals of the fork have arrived, for at most 1.5 s. */
export async function openStop(
  d: Deps, expId: string, nodeId: string, picks: () => Picks, wait: (ms: number) => Promise<void>,
): Promise<OpenNodeResult> {
  const r = await d.rpg.openNode(expId, nodeId);
  void d.moments.firstTry(MODULE).catch((err: unknown) => { if (!offline(err)) console.warn('[rpg-expedition] first try', err); });
  if ('blocked' in r && r.blocked !== 'waiting') return r;
  const forked = ('blocked' in r ? true : r.decidedBy === 'agreed' || r.decidedBy === 'turn' || r.decidedBy === 'coin') && forkFrom(expeditionIn(d, expId)!).length > 1;
  for (let i = 0; forked && i < 10 && !picks().bothLocked; i++) await wait(100);
  try {
    await Promise.race([settleFork(d, expId, picks()), wait(1500)]);
  } catch (err) {
    if (!(err instanceof RpgError) && !offline(err)) throw err;
  }
  return r;
}

/** A scene is for two when it holds a Crossroads for two; a tie-up always is. */
export function followUpTogether(p: Pick<Pending, 'kind'>, scene: { together?: boolean; sections?: { beats: unknown[] }[] } | undefined): boolean {
  if (isTogether({ kind: p.kind })) return true;
  if (p.kind !== 'scene' || !scene) return false;
  return Boolean(scene.together) || (scene.sections ?? []).some((s) => s.beats.some((b) => {
    const beat = b as { k?: unknown; together?: unknown };
    return beat.k === 'crossroads' && beat.together === true;
  }));
}
/** Both phones land in the same run: its name comes from the stop, or from the try before it. */
export async function openFollowUp(d: Deps, expId: string, p: Pending, together: boolean): Promise<string> {
  if (p.openRunId) return p.openRunId;
  const runId = await d.rpg.openRun({
    kind: p.kind, defId: p.defId, origin: { free: true }, returnTo: d.links.expedition(expId), together, key: followKey(expId, p),
  });
  await mergeTrip(d, expId, { follow: { [p.node.id]: runId } });
  return runId;
}

// ------------------------------------------------------------------------------------------------ Waymarks

export const marksIn = (d: Pick<Deps, 'db'>, expId: string): WaymarkDoc[] =>
  d.db.list<WaymarkDoc>(COLL.waymarks).map((s) => s.data).filter((w) => w.expeditionId === expId && writable(w.v));

export interface MarkDraft { text: string; stamp: Id | null; onArrival: boolean }
export async function pinWaymark(
  d: Deps, e: ExpeditionDoc, nodeId: string, draft: MarkDraft, o: { heroName: string; partnerOnMap: boolean },
): Promise<'pinned' | 'full' | 'empty'> {
  const node = nodeOf(e.map, nodeId);
  const text = cleanText(draft.text);
  if (!node || (!text && !draft.stamp)) return 'empty';
  const id = waymarkId(e.id, nodeId, d.me);
  const mine = marksIn(d, e.id).filter((w) => w.from === d.me);
  const old = mine.find((w) => w.id === id);
  if (!old && mine.length >= PER_AUTHOR) return 'full';
  const doc: WaymarkDoc = {
    v: V, id, expeditionId: e.id, nodeId, row: node.row, from: d.me, text, stamp: draft.stamp, onArrival: draft.onArrival,
    at: old?.at ?? d.now(), ...(old ? { editedAt: d.now() } : {}),
  };
  await d.db.set(COLL.waymarks, id, doc);
  if (old) return 'pinned';
  const first = !all<YarnEntry>(d, 'yarn').some((y) => y.kind === 'waymark.left' && y.by === d.me && y.data.expeditionId === e.id);
  if (first) await d.rpg.say({ by: d.me, kind: 'waymark.left', chapterId: e.chapterId, data: { expeditionId: e.id, nodeId, row: node.row } });
  if (d.partner && !o.partnerOnMap) {
    await d.moments.tell('waymark', { link: d.links.expedition(e.id), line: say('mark.notice', { hero: o.heroName }) });
  }
  return 'pinned';
}
export const unpinWaymark = (d: Deps, id: string): Promise<void> => d.db.del(COLL.waymarks, id);
export async function readWaymark(d: Deps, w: WaymarkDoc): Promise<void> {
  if (w.from !== d.me && !w.readAt) await d.db.merge(COLL.waymarks, w.id, { readAt: d.now() });
}

// ------------------------------------------------------------------------------------------------ the stall

/** Puts the stall up unless the other phone already has. `build` runs only when there is none. */
export async function setUpStall(d: Deps, runId: string, build: () => StallDoc): Promise<void> {
  if (d.db.get(COLL.stalls, runId) || !d.online()) return;
  try {
    await d.db.set(COLL.stalls, runId, build(), { ifRev: 0 });
  } catch (err) {
    if (!(err instanceof ConflictError) && !(err instanceof OfflineError)) throw err;
  }
}
export async function stepUp(d: Deps, stall: StallDoc): Promise<void> {
  if (!stall.here[d.me] && writable(stall.v)) await d.db.merge(COLL.stalls, stall.runId, { here: { [d.me]: 1 } });
}
export type BuyResult = 'bought' | 'beaten' | 'short' | 'offline' | 'gone';
export async function buyGood(d: Deps, runId: string, slot: string): Promise<BuyResult> {
  const stall = d.db.get<StallDoc>(COLL.stalls, runId)?.data;
  const good: StallGood | undefined = stall?.goods.find((g) => g.id === slot);
  if (!stall || !good || !leftOf(stall, good) || !writable(stall.v)) return 'gone';
  const copy = soldOf(stall, slot) + 1;
  const r = await d.rpg.buy({
    key: buyKey(runId, slot, copy), shells: good.shells, bundle: bundleOf(good), moduleId: MODULE, itemRef: `${MODULE}:${slot}`,
  });
  if (r === 'short' || r === 'offline') return r;
  // the name on the copy is whoever's payment handed it out, also when this phone closed before writing it down
  const by = r.duplicate ? read<ReceiptDoc>(d, 'receipts', `grant.buy.${buyKey(runId, slot, copy)}.g`)?.by ?? d.me : d.me;
  await d.db.merge(COLL.stalls, runId, { sold: { [slot]: { [copy]: by } } });
  return by === d.me ? 'bought' : 'beaten';
}
export async function finishTrader(d: Deps, runId: string): Promise<void> {
  const stall = d.db.get<StallDoc>(COLL.stalls, runId)?.data;
  const receipt = await d.rpg.finishRun(runId, {
    result: 'traded', bundle: {}, took: tookOf(d, Object.keys(stall?.here ?? {})),
    yarn: { bought: stall ? boughtBy(stall) : 0, shell: stall?.shell ?? '' },
  });
  await reward(d, receipt, runId);
}
/** The quest, the day stamp, and my half of the Pearls when both of us were there. */
async function reward(d: Deps, receipt: GrantReceipt, runId: string): Promise<void> {
  await d.moments.nodeDone(runId, MODULE);
  if (receipt.joint) await d.moments.jointAct(`run.${runId}`, MODULE);
}
/** Me, and my partner when that side was really there. */
const tookOf = (d: Deps, there: readonly string[]): MemberId[] =>
  [d.me, ...(d.partner && there.includes(d.partner) ? [d.partner] : [])];

// ------------------------------------------------------------------------------------------------ the cache

const mergeCache = (d: Deps, runId: string, patch: object): Promise<unknown> => d.db.merge(COLL.caches, runId, { v: V, runId, ...patch });
export const cacheIn = (d: Pick<Deps, 'db'>, runId: string): CacheDoc => ({ v: V, runId, lean: {}, ...d.db.get<Partial<CacheDoc>>(COLL.caches, runId)?.data });
export async function liftLid(d: Deps, runId: string): Promise<void> {
  if (!cacheIn(d, runId).lid) await mergeCache(d, runId, { lid: d.me });
}
export const leanTo = (d: Deps, runId: string, side: 0 | 1): Promise<unknown> => mergeCache(d, runId, { lean: { [d.me]: side } });
export async function takeBasket(d: Deps, run: RunDoc, basket: Basket, cache: CacheView): Promise<GrantReceipt> {
  const doc = cacheIn(d, run.id);
  const receipt = await d.rpg.finishRun(run.id, {
    result: 'opened', bundle: { loot: [{ tableId: cache.tableId, level: run.level }], mats: { [basket.materialId]: basket.n } },
    took: tookOf(d, [...Object.keys(doc.lean), ...(doc.lid ? [doc.lid] : [])]), yarn: { pick: basket.materialId },
  });
  if (!receipt.duplicate) await mergeCache(d, run.id, { took: { by: d.me, materialId: basket.materialId } });
  await reward(d, receipt, run.id);
  return receipt;
}

// ------------------------------------------------------------------------------------------------ memory and tidying up

/** Compares my Kitbag with last time. Never while anything is loading or away: an empty cache is not a clear-out. */
export async function rememberKit(d: Deps, items: Parameters<typeof diffKit>[1]): Promise<void> {
  if (!d.online() || d.db.isLoading(COLLECTIONS.items) || d.db.isLoading(COLL.kitlog)) return;
  const old = d.db.get<KitLogDoc>(COLL.kitlog, d.me)?.data;
  const next = writable(old?.v) ? diffKit(old, items, d.me, d.now()) : null;
  if (next) await d.db.set(COLL.kitlog, d.me, next);
}

const SWEEP_AFTER = 30 * DAY;
const SWEEP_MAX = 20;
/** Stalls and chests of trips that ended more than 30 days ago. Waymarks and trips stay: they are the couple's. */
export async function sweep(d: Deps): Promise<number> {
  const old = (expId: string | undefined): boolean => {
    const e = expId ? expeditionIn(d, expId) : undefined;
    return Boolean(e && e.status !== 'active' && d.now() - (e.doneAt ?? d.now()) > SWEEP_AFTER);
  };
  const stalls = d.db.list<StallDoc>(COLL.stalls).filter((s) => old(s.data.expeditionId)).map((s) => [COLL.stalls, s.id] as const);
  const caches = d.db.list<CacheDoc>(COLL.caches).filter((s) => {
    const run = runIn(d, s.id);
    // a run is swept with its month, and then nobody can tell whose chest this was
    return run ? 'expeditionId' in run.origin && old(run.origin.expeditionId) : d.now() - s.updatedAt > SWEEP_AFTER;
  }).map((s) => [COLL.caches, s.id] as const);
  const gone = [...stalls, ...caches].slice(0, SWEEP_MAX);
  for (const [coll, id] of gone) await d.db.del(coll, id);
  return gone.length;
}

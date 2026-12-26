// Everything this kit writes: the discovery, fact and usage logs, and the hidden coves (spec 4.10, 4.12, 5).
// Logs are plain merges and increments, so they work offline; only the coves need a compare-and-set.
import { useMemo } from 'react';
import { ConflictError, OfflineError, db, now, session, useCollection, useDoc } from '@/core/sdk';
import type { BatchOp, Doc } from '@/core/sdk';
import { activity, rewards } from '@/core/services';
import { CATALOG, grantItem, useGoodsReady, useInventory } from '@/kits/pet-goods-kit';
import { HIDDEN_COVES, coveProgress, evaluateCoves, needsMet } from './coves';
import type { Counts } from './coves';
import { DESTINATIONS } from './destinations';
import { knownItems, setCatalog } from './goodsCatalog';
import { NEIGHBOURS } from './neighbours';
import { discovery, loadWorldPack } from './pack';
import type {
  CoveCounts, CoveCountsInput, CoveDoc, CoveRow, DiscoveryDoc, DiscoveryEntry, FactDoc, ItemId, MemberId, ModuleId,
  StoryInputs, UsageDoc, VoyageStory,
} from './types';

// From here on, links that the goods catalog does not know are treated as absent.
if (Object.keys(CATALOG).length > 0) setCatalog(CATALOG);

export const DISCOVERIES = 'pet-world-kit.discoveries';
export const FACTS = 'pet-world-kit.facts';
export const USAGE = 'pet-world-kit.usage';
export const COVES = 'pet-world-kit.coves';
const COUNTS_ID = '_counts';

const LOAD_LIMIT_MS = 3000;
/** How long the phone that revived a cove has to hand everything over before another sync finishes the job. */
const DELIVERY_GRACE_MS = 60_000;

const DISCOVERY_IDS = /* @__PURE__ */ new Set(/* @__PURE__ */ DESTINATIONS.flatMap((d) => d.discoveries));
const NEIGHBOUR_BY_ID = /* @__PURE__ */ new Map(/* @__PURE__ */ NEIGHBOURS.map((n) => [n.id, n]));
const COVE_BY_ID = /* @__PURE__ */ new Map(/* @__PURE__ */ HIDDEN_COVES.map((c) => [c.id, c]));

/** Bring collections up to date, but never hang: on a stalled network carry on with what this phone has. */
async function ready(...colls: string[]): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => { timer = setTimeout(resolve, LOAD_LIMIT_MS); });
  try {
    await Promise.race([Promise.all(colls.map((c) => db.load(c).catch(() => undefined))), limit]);
  } finally {
    clearTimeout(timer);
  }
}

const people = (by: Record<MemberId, true> | undefined): MemberId[] => Object.keys(by ?? {}).sort();
const count = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

function byOf(ids: readonly MemberId[] | undefined): Record<MemberId, true> {
  const mine = session.get().me?.id;
  const list = ids && ids.length > 0 ? ids : mine ? [mine] : [];
  return Object.fromEntries(list.map((id) => [id, true as const]));
}

// ---- discoveries and facts ---------------------------------------------------------------------------------

/** Everything found so far, oldest first. */
export function useDiscoveries(): DiscoveryEntry[] {
  const { docs } = useCollection<DiscoveryDoc>(DISCOVERIES);
  return useMemo(
    () => docs
      .filter((d) => d.data && DISCOVERY_IDS.has(d.id))
      .map((d) => ({ id: d.id, by: people(d.data.by), firstAt: d.createdAt, times: Math.max(1, count(d.data.n)) }))
      .sort((a, b) => a.firstAt - b.firstAt || (a.id < b.id ? -1 : 1)),
    [docs],
  );
}

/** Safe to repeat: only `times` grows. `isNew` = nobody in this Raft had it before, as far as this phone knows. */
export async function recordDiscovery(id: string, opts?: { by?: MemberId[] }): Promise<{ isNew: boolean }> {
  if (!DISCOVERY_IDS.has(id)) throw new Error(`pet-world-kit: unknown discovery "${id}"`);
  await ready(DISCOVERIES);
  const isNew = !db.get(DISCOVERIES, id);
  await db.batch([
    { op: 'merge', coll: DISCOVERIES, id, patch: { by: byOf(opts?.by) } },
    { op: 'inc', coll: DISCOVERIES, id, field: 'n', by: 1 },
  ]);
  return { isNew };
}

/** Unlocked fact ids, couple-wide, oldest first. */
export function useFacts(): string[] {
  const { docs } = useCollection<FactDoc>(FACTS);
  return useMemo(() => [...docs].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1)).map((d) => d.id), [docs]);
}

export async function unlockFact(id: string, via?: string): Promise<{ isNew: boolean }> {
  await ready(FACTS);
  const known = db.get<FactDoc>(FACTS, id);
  await db.merge(FACTS, id, { by: byOf(undefined), ...(via && !known?.data?.via ? { via } : {}) });
  return { isNew: !known };
}

// ---- stories -------------------------------------------------------------------------------------------------

function flattenUsage(docs: readonly Doc<UsageDoc>[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of docs) for (const [key, n] of Object.entries(d.data ?? {})) out[`${d.id}:${key}`] = count(n);
  return out;
}

/** What composeVoyageStory needs from this Raft. Wait for `ready` before composing. */
export function useStoryInputs(): StoryInputs {
  const found = useCollection<DiscoveryDoc>(DISCOVERIES);
  const usage = useCollection<UsageDoc>(USAGE);
  const goods = useInventory({ owner: 'any' });
  const goodsLoaded = useGoodsReady();
  const seen = useMemo(() => found.docs.map((d) => d.id).filter((id) => DISCOVERY_IDS.has(id)), [found.docs]);
  const used = useMemo(() => flattenUsage(usage.docs), [usage.docs]);
  const owned = useMemo(() => [...new Set(goods.map((g) => g.itemId))].sort(), [goods]);
  const isReady = !found.loading && !usage.loading && goodsLoaded;
  return useMemo(() => ({ ready: isReady, seen, usage: used, owned }), [isReady, seen, used, owned]);
}

/** One increment per line used, all in one offline-safe batch. */
export function usageOps(lineIds: readonly string[]): BatchOp[] {
  return [...new Set(lineIds)].flatMap((id): BatchOp[] => {
    const at = id.indexOf(':');
    return at > 0 && at < id.length - 1 ? [{ op: 'inc', coll: USAGE, id: id.slice(0, at), field: id.slice(at + 1), by: 1 }] : [];
  });
}

/** Call once per voyage, on the phone that opened it, after the story is stored in the voyage document. */
export async function commitStory(
  seed: string, story: VoyageStory, crew: MemberId[],
): Promise<{ newDiscovery: boolean; newFacts: string[] }> {
  if (!seed) throw new Error('pet-world-kit: commitStory needs the voyage id');
  const pack = await loadWorldPack();
  const found = discovery(story.discoveryId, pack);
  const { isNew } = await recordDiscovery(found.id, { by: crew });
  const ops = usageOps(story.lineIds);
  if (ops.length > 0) await db.batch(ops);

  const facts: [id: string | undefined, via: string][] = [
    [story.isRevisit ? undefined : found.factId, `d:${found.id}`],
    [story.neighbourId ? NEIGHBOUR_BY_ID.get(story.neighbourId)?.factId : undefined, `nb:${story.neighbourId ?? ''}`],
    [DESTINATIONS.find((d) => d.id === found.destinationId)?.factId, `dest:${found.destinationId}`],
  ];
  await ready(FACTS);
  const newFacts: string[] = [];
  for (const [id, via] of facts) {
    if (id && !db.get(FACTS, id) && (await unlockFact(id, via)).isNew) newFacts.push(id);
  }
  return { newDiscovery: isNew, newFacts };
}

/** Neighbours met in stories, most met first. */
export function useNeighboursMet(): { id: string; times: number }[] {
  const { data } = useDoc<UsageDoc>(USAGE, 'nb');
  return useMemo(
    () => Object.entries(data ?? {})
      .filter(([id, n]) => NEIGHBOUR_BY_ID.has(id) && count(n) > 0)
      .map(([id, times]) => ({ id, times }))
      .sort((a, b) => b.times - a.times || (a.id < b.id ? -1 : 1)),
    [data],
  );
}

// ---- hidden coves ----------------------------------------------------------------------------------------------

function rowsOf(docs: readonly Doc<CoveDoc | CoveCounts>[], discoveries: number): CoveRow[] {
  const byId = new Map(docs.map((d) => [d.id, d.data]));
  const stored = byId.get(COUNTS_ID) as CoveCounts | undefined;
  const counts: Counts = { coupleTides: count(stored?.coupleTides), sketches: count(stored?.sketches), discoveries };
  return HIDDEN_COVES.map((cove) => {
    const doc = byId.get(cove.id) as CoveDoc | undefined;
    const state = doc?.state ?? 'unknown';
    const row: CoveRow = { id: cove.id, state, ready: state === 'found' && needsMet(cove, counts), progress: coveProgress(cove, counts) };
    if (doc) row.foundAt = doc.foundAt;
    if (doc?.revivedAt !== undefined) row.revivedAt = doc.revivedAt;
    return row;
  });
}

const foundCount = (): number => db.list(DISCOVERIES).filter((d) => DISCOVERY_IDS.has(d.id)).length;

/** Always 13 rows, in order. */
export function useHiddenCoves(): CoveRow[] {
  const coves = useCollection<CoveDoc | CoveCounts>(COVES);
  const found = useCollection<DiscoveryDoc>(DISCOVERIES);
  const n = useMemo(() => found.docs.filter((d) => DISCOVERY_IDS.has(d.id)).length, [found.docs]);
  return useMemo(() => rowsOf(coves.docs, n), [coves.docs, n]);
}

/**
 * Tell the kit how far the two have come; it may find the next cove. Call on opening a pet screen, with whichever
 * counts the caller knows. Quiet: no reward, no feed post, and never an error for being offline.
 */
export async function syncHiddenCoves(counts: CoveCountsInput): Promise<{ found: string[] }> {
  await ready(COVES, DISCOVERIES);
  const stored = db.get<CoveCounts>(COVES, COUNTS_ID)?.data;
  const patch: CoveCounts = {};
  for (const key of ['coupleTides', 'sketches'] as const) {
    const given = Math.floor(count(counts[key]));
    if (given > count(stored?.[key])) patch[key] = given;
  }
  if (Object.keys(patch).length > 0) await db.merge(COVES, COUNTS_ID, { ...patch });

  for (const doc of db.list<CoveDoc>(COVES)) {
    const d = doc.data;
    if (d?.state === 'revived' && !d.sent && now() - count(d.revivedAt) > DELIVERY_GRACE_MS) await deliver(doc.id, 'pet-cove');
  }

  const rows = rowsOf(db.list(COVES), foundCount());
  const all: Counts = { coupleTides: 0, sketches: 0, discoveries: foundCount(), ...stored, ...patch };
  const found: string[] = [];
  for (const id of evaluateCoves(rows, all).toFind) {
    try {
      await db.set(COVES, id, { state: 'found', foundAt: now() }, { ifRev: 0 });
      found.push(id);
    } catch (e) {
      if (e instanceof ConflictError) found.push(id); // the other phone heard first
      else if (!(e instanceof OfflineError)) throw e; // offline: the next sync asks again
    }
  }
  return { found };
}

/** Hand over a revived cove's gifts. Every part is keyed, so doing it twice gives nothing twice. */
async function deliver(id: string, feature: ModuleId): Promise<ItemId[]> {
  const cove = COVE_BY_ID.get(id);
  if (!cove) return [];
  const key = `pet-world-kit:cove:${id}`;
  let complete = true;
  // The cove is revived already, so a part that fails is left for a later sync and never undoes the rest.
  const send = async (what: string, run: () => Promise<unknown>): Promise<boolean> => {
    try {
      await run();
      return true;
    } catch (e) {
      complete = false;
      console.warn(`[pet-world-kit] ${what} from ${id} will be sent again later`, e);
      return false;
    }
  };
  const given: ItemId[] = [];
  for (const itemId of knownItems(cove.itemSet)) {
    if (await send(itemId, () => grantItem(itemId, { to: 'raft', via: 'keystone', key: `${key}:${itemId}`, quiet: true }))) given.push(itemId);
  }
  await send('the Pearl', () => rewards.grant({ feature, reason: `Word back from ${cove.name}`, pearls: 1, xp: 30, key }));
  await send('the news', () => activity.post({ feature, text: `heard back from ${cove.name}`, icon: '🏮', together: true, key }));
  if (complete) await db.merge(COVES, id, { sent: true });
  return given;
}

/**
 * "Send word to the cove." Either partner may tap; exactly one tap wins and hands over the gifts.
 * `ok: false` means the cove is not ready, or the phone is offline.
 */
export async function reviveCove(id: string, opts: { feature: ModuleId }): Promise<{ ok: boolean; items: ItemId[] }> {
  await ready(COVES, DISCOVERIES);
  const doc = db.get<CoveDoc>(COVES, id);
  if (doc?.data?.state === 'revived') return { ok: true, items: [] };
  const row = rowsOf(db.list(COVES), foundCount()).find((r) => r.id === id);
  if (!doc || !row?.ready) return { ok: false, items: [] };
  try {
    await db.set(COVES, id, { ...doc.data, state: 'revived', revivedAt: now() }, { ifRev: doc.rev });
  } catch (e) {
    if (e instanceof ConflictError) return { ok: true, items: [] };
    if (e instanceof OfflineError) return { ok: false, items: [] };
    throw e;
  }
  return { ok: true, items: await deliver(id, opts.feature) };
}

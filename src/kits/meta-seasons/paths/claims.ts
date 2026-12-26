// Opening gifts (4.12, 4.13): one compare-and-set claim per gift; then, behind it, one grant and the settled flag.
import { pathById } from '../content/paths';
import { type Core, wrappedItemSteps } from '../core';
import { COLL, type ClaimDoc, pathClaimId } from '../docs';
import { ConflictError, OfflineError } from '@/core/sdk';
import type { ClaimResult, PathStep } from '../types';
import { claimableOf } from './engine';
import type { TideGift } from './tidegifts';

export const REPAIR_AFTER_MS = 60_000;

/** True while a grant is only queued: the claim stays unsettled so the runtime asks again. */
export function isPending(receipt: unknown): boolean {
  if (typeof receipt !== 'object' || receipt === null) return false;
  const r = receipt as { pending?: unknown; queued?: unknown };
  return r.pending === true || r.queued === true;
}

/** Pays a claim. Safe to repeat on either phone: the grant is idempotent by key and source. */
export async function settle(core: Core, claimId: string, claim: Pick<ClaimDoc, 'key'>): Promise<boolean> {
  if (claim.key) {
    const receipt = await core.ports().grant({ key: claim.key, sourceId: claimId });
    if (isPending(receipt)) return false;
  }
  await core.data.merge(COLL.claims, claimId, { settled: true });
  return true;
}

type Outcome = 'me' | 'partner' | 'offline';
/** Runs a payment, now or a little later. */
type Later = (pay: () => void) => void;
const atOnce: Later = (pay) => pay();
type NewClaim = Omit<ClaimDoc, 'by' | 'at' | 'settled'>;

/** Claims this phone is opening or paying right now. The repair leaves them alone; it would only ask twice. */
const underWay = new WeakMap<Core, Set<string>>();
function underWayOn(core: Core): Set<string> {
  let set = underWay.get(core);
  if (!set) underWay.set(core, (set = new Set()));
  return set;
}

async function create(core: Core, claimId: string, claim: NewClaim, later: Later = atOnce): Promise<Outcome> {
  const me = core.data.people().me;
  if (!me) return 'offline';
  const known = core.snap().claims.get(claimId);
  if (known) return known.by === me.id ? 'me' : 'partner';
  const busy = underWayOn(core);
  busy.add(claimId); // before the write: the runner looks as soon as the document shows
  try {
    const doc: ClaimDoc = { ...claim, by: me.id, at: core.ports().now(), settled: false };
    await core.data.set(COLL.claims, claimId, doc, { ifRev: 0 });
  } catch (e) {
    busy.delete(claimId);
    if (e instanceof ConflictError) {
      // My own second device, or a double tap, can be the one that was first.
      return core.data.get<ClaimDoc>(COLL.claims, claimId)?.data?.by === me.id ? 'me' : 'partner';
    }
    if (e instanceof OfflineError) return 'offline';
    throw e;
  }
  core.ports().bump?.('meta-seasons.gifts');
  // The claim stands whatever happens to the payment, so opening never waits for it. One that fails stays unsettled,
  // and the runtime's `repairClaims` asks again.
  later(() => {
    settle(core, claimId, claim)
      .catch((e: unknown) => console.warn('[almanac] a gift will be paid later', e))
      .finally(() => busy.delete(claimId));
  });
  return 'me';
}

/** Drops the keys that have no value: documents hold JSON only. */
function pathClaim(pathId: string, step: PathStep): NewClaim {
  const claim: NewClaim = { kind: 'path', pathId, n: step.n };
  if (step.key) claim.key = step.key;
  if (step.reward.itemRef) claim.itemRef = step.reward.itemRef;
  return claim;
}

export async function claimStep(core: Core, pathId: string, n: number, later?: Later): Promise<ClaimResult> {
  const s = core.snap();
  if (!s.paths.open) return { ok: false, step: n, reason: 'locked' };
  const step = pathById(pathId)?.steps[n - 1];
  if (!step || n > (s.paths.progress[pathId]?.steps ?? 0)) return { ok: false, step: n, reason: 'not-reached' };
  const by = await create(core, pathClaimId(pathId, n), pathClaim(pathId, step), later);
  if (by === 'offline') return { ok: false, step: n, reason: 'offline' };
  if (step.reward.itemRef && wrappedItemSteps(core.snap(), pathId).length === 0) {
    core.ports().resolve?.(`path.${pathId}`, 'both').catch(() => undefined);
  }
  return { ok: true, step: n, reward: step.reward, by };
}

/**
 * Ascending, one at a time, stopping at the first `offline`. Writes leave a phone in order, so the payments start
 * after the last claim: in between, each would hold up the next gift.
 */
export async function claimAll(core: Core, pathId: string): Promise<ClaimResult[]> {
  const p = core.snap().paths.progress[pathId];
  const out: ClaimResult[] = [];
  const payments: (() => void)[] = [];
  try {
    for (const n of p ? claimableOf(p.steps, new Set(p.claimed)) : []) {
      const r = await claimStep(core, pathId, n, (pay) => payments.push(pay));
      out.push(r);
      if (!r.ok && r.reason === 'offline') break;
    }
  } finally {
    payments.forEach((pay) => pay()); // whatever stopped the row, what was claimed is paid
  }
  return out;
}

export async function claimTide(core: Core, gift: TideGift): Promise<Outcome> {
  const claim: NewClaim = { kind: gift.kind, tideId: gift.tide.id, year: gift.year };
  if (gift.key) claim.key = gift.key;
  if (gift.itemRef) claim.itemRef = gift.itemRef;
  const by = await create(core, gift.claimId, claim);
  if (by === 'me' && gift.kind === 'tide') core.ports().bump?.('meta-seasons.tides-caught');
  if (by !== 'offline') core.ports().resolve?.(`${gift.tide.id}.${gift.year}`, 'both').catch(() => undefined);
  return by;
}

/** Claims somebody opened but nobody paid: mine at once, anyone's after a minute.
 *  Not the ones this phone is still busy with. */
export async function repairClaims(core: Core): Promise<number> {
  const { claims, people } = core.snap();
  const now = core.ports().now();
  const busy = underWayOn(core);
  let done = 0;
  let failure: unknown;
  for (const [id, c] of claims) {
    if (c.settled || busy.has(id) || !(c.by === people.me?.id || now - c.at > REPAIR_AFTER_MS)) continue;
    try {
      if (await settle(core, id, c)) done++;
    } catch (e) {
      failure ??= e; // one claim that cannot be paid must not hold up the others
    }
  }
  if (failure !== undefined) throw failure;
  return done;
}

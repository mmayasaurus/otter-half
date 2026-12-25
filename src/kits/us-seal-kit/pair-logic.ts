// Sealed pair: pure state derivation and write planning (spec 4.1 and 4.2). Nothing here reads a clock,
// a database or the session: the snapshot, `now` and `synced` are passed in, so every race is replayable.
import type { BatchOp, Json } from '@/core/sdk';
import { SealError } from './errors';
import { assertBodySize, cleanTeaser, gateId, partId, slipId } from './ids';
import type {
  MemberId, PairGateDoc, PairOptions, PairPartDoc, PairSlipDoc, PairState, PairTerms, PairVia,
} from './types';

export interface DocLike<D> { data: D; rev: number; pending: boolean }

export interface PairSnapshot<T> {
  /** my part */
  mine?: DocLike<PairPartDoc<T>>;
  /** the partner's part */
  theirs?: DocLike<PairPartDoc<T>>;
  gate?: DocLike<PairGateDoc>;
  /** my private slip */
  slip?: DocLike<PairSlipDoc<T>>;
}

export interface PairCtx {
  me: MemberId;
  /** server-synchronised now() */
  now: number;
  /** this phone's cache is known to be current with the server (sync-logic.ts) */
  synced: boolean;
  defaults?: PairOptions;
  /** the local cache has been read (default true) */
  ready?: boolean;
}

export const GUARD_MS = 60_000;
export const DEFAULT_LAPSE_HOURS = 72;
const HOUR = 3_600_000;

export function termsFrom(opts: PairOptions | undefined): PairTerms {
  const rule = opts?.rule ?? { type: 'both-in' };
  if (rule.type === 'at') {
    if (!Number.isFinite(rule.when)) throw new SealError('bad-rule');
    return { rule: { type: 'at', when: rule.when }, lapseHours: null };
  }
  if (rule.type !== 'both-in') throw new SealError('bad-rule');
  const lapse = opts?.lapseHours === undefined ? DEFAULT_LAPSE_HOURS : opts.lapseHours;
  if (lapse !== null && !(Number.isFinite(lapse) && lapse > 0)) throw new SealError('bad-rule');
  return { rule: { type: 'both-in' }, lapseHours: lapse };
}

/** When a part drifts over as a letter if the other never arrives; undefined when it cannot lapse. */
export function lapsesAt(part: PairPartDoc<unknown>): number | undefined {
  const terms = part.terms;
  if (!terms || terms.rule.type !== 'both-in' || terms.lapseHours === null || terms.lapseHours === undefined) return undefined;
  return part.sealedAt + terms.lapseHours * HOUR;
}

const confirmed = (d: DocLike<unknown> | undefined): boolean => !!d && d.rev > 0 && !d.pending;
const isRemoved = (p: PairPartDoc<unknown>): boolean => typeof p.removedAt === 'number';
const ruleOf = (p: PairPartDoc<unknown>): PairTerms['rule'] => p.terms?.rule ?? { type: 'both-in' };

interface Reading { via?: PairVia; blockedBy?: 'sync' | 'rule' }

/** Rows R1–R5 of the readability table, for the partner's part P as seen from my phone. */
function readPartner<T>(snap: PairSnapshot<T>, ctx: PairCtx): Reading {
  const P = snap.theirs?.data;
  if (!P) return {};
  const M = snap.mine;
  const rule = ruleOf(P);
  // What the rules alone say, ignoring confirmation and sync.
  let natural: PairVia | undefined;
  let needsConfirm = false;
  if (rule.type === 'both-in') {
    if (M) { natural = 'pair'; needsConfirm = true; }
    else {
      const at = lapsesAt(P);
      if (at !== undefined && ctx.now >= at) natural = 'lapsed';
    }
  } else if (ctx.now >= rule.when) natural = 'rule';

  if (typeof P.releasedAt === 'number') return { via: 'released' }; // R1
  if (typeof snap.slip?.data.seenAt === 'number') return { via: natural ?? 'pair' }; // R2
  if (natural === undefined) return rule.type === 'at' ? { blockedBy: 'rule' } : {};
  if ((needsConfirm && !confirmed(M)) || !ctx.synced) return { blockedBy: 'sync' }; // R3–R5 need sync
  return { via: natural };
}

function openToPartner<T>(snap: PairSnapshot<T>, ctx: PairCtx): false | PairVia {
  const M = snap.mine;
  if (!M) return false;
  const part = M.data;
  if (typeof part.releasedAt === 'number') return 'released';
  const rule = ruleOf(part);
  if (rule.type === 'both-in') {
    if (snap.theirs) return confirmed(M) ? 'pair' : false;
    const at = lapsesAt(part);
    return at !== undefined && ctx.now >= at - GUARD_MS ? 'lapsed' : false;
  }
  return ctx.now >= rule.when - GUARD_MS ? 'rule' : false;
}

function revealedAtFor<T>(via: PairVia, snap: PairSnapshot<T>): number | undefined {
  const P = snap.theirs?.data;
  if (!P) return undefined;
  const rule = ruleOf(P);
  switch (via) {
    case 'released': return P.releasedAt;
    case 'pair': return Math.max(snap.mine?.data.sealedAt ?? 0, P.sealedAt);
    case 'lapsed': return lapsesAt(P) ?? P.sealedAt;
    case 'rule': return rule.type === 'at' ? Math.max(rule.when, P.sealedAt) : P.sealedAt;
  }
}

/** The whole of section 4.1: what this phone may show for one pair. */
export function derivePair<T>(snap: PairSnapshot<T>, ctx: PairCtx): PairState<T> {
  const M = snap.mine;
  const P = snap.theirs;
  const seenAt = snap.slip?.data.seenAt;
  const state: PairState<T> = { ready: ctx.ready ?? true, status: 'empty' };

  const draft = snap.slip?.data.draft?.[0];
  if (draft !== undefined) state.draft = draft;
  if (typeof seenAt === 'number') state.seenAt = seenAt;

  const reading = readPartner(snap, ctx);
  const theirsRemoved = !!P && isRemoved(P.data);

  if (M) {
    const part = M.data;
    const removed = isRemoved(part);
    const open = openToPartner(snap, ctx);
    const mine: NonNullable<PairState<T>['mine']> = {
      sealedAt: part.sealedAt,
      pending: M.pending || M.rev === 0,
      openToPartner: open,
      locked: open !== false || removed,
    };
    if (!removed && part.body !== undefined && part.body !== null) mine.body = part.body;
    if (typeof part.editedAt === 'number') mine.editedAt = part.editedAt;
    if (!removed && part.teaser) mine.teaser = part.teaser;
    if (removed) mine.removed = true;
    const at = lapsesAt(part);
    if (at !== undefined && !P && typeof part.releasedAt !== 'number' && !removed) mine.lapsesAt = at;
    state.mine = mine;
  }

  if (P) {
    const part = P.data;
    const theirs: NonNullable<PairState<T>['theirs']> = { exists: true };
    if (theirsRemoved) theirs.removed = true;
    else {
      if (part.teaser) theirs.teaser = part.teaser;
      if (reading.via) {
        if (part.body !== undefined && part.body !== null) theirs.body = part.body;
        theirs.via = reading.via;
        theirs.sealedAt = part.sealedAt;
        if (reading.via === 'released') theirs.releasedEarly = true;
      }
    }
    state.theirs = theirs;
  }

  // waiting: why theirs is not readable yet
  if (P && !theirsRemoved && !reading.via) {
    if (reading.blockedBy) state.waiting = reading.blockedBy;
  } else if (!P && M) {
    const rule = ruleOf(M.data);
    if (rule.type === 'both-in') state.waiting = 'partner';
    else if (ctx.now < rule.when) state.waiting = 'rule';
  }

  // opensAt: the opening time of an 'at' rule
  const atRule = [P?.data, M?.data].map((p) => (p ? ruleOf(p) : undefined)).find((r) => r?.type === 'at')
    ?? (!M && !P && ctx.defaults?.rule?.type === 'at' ? ctx.defaults.rule : undefined);
  if (atRule && atRule.type === 'at') state.opensAt = atRule.when;

  // status
  const readable = !!reading.via || theirsRemoved;
  if (M && P) state.status = readable && (typeof seenAt === 'number' || theirsRemoved) ? 'revealed' : 'both';
  else if (M) state.status = 'mine-only';
  else if (P) state.status = 'theirs-only';

  if (reading.via && !theirsRemoved) {
    const at = revealedAtFor(reading.via, snap);
    if (typeof at === 'number') state.revealedAt = at;
  }
  return state;
}

/** The next moment the derived state can change by time alone, as a delay clamped to 1 s … 12 h. */
export function nextBoundaryDelay<T>(snap: PairSnapshot<T>, now: number): number | undefined {
  const times: number[] = [];
  for (const d of [snap.mine?.data, snap.theirs?.data]) {
    if (!d) continue;
    const rule = ruleOf(d);
    const t = rule.type === 'at' ? rule.when : lapsesAt(d);
    if (t !== undefined) times.push(t, t - GUARD_MS);
  }
  const next = times.filter((t) => t > now).sort((a, b) => a - b)[0];
  if (next === undefined) return undefined;
  return Math.min(12 * HOUR, Math.max(1000, next - now));
}

// ------------------------------------------------------------------------------------------------ planning

export interface PairPlan { ops: BatchOp[]; kind: 'plain' | 'cas' | 'noop' }

const gateTouch = (coll: string, pairId: string, ctx: PairCtx, ifRev?: number): BatchOp => ({
  op: 'merge', coll, id: gateId(pairId),
  patch: { v: 1, kind: 'gate', pairId, touch: { [ctx.me]: ctx.now } },
  ...(ifRev === undefined ? {} : { opts: { ifRev } }),
});
const slipMerge = (coll: string, pairId: string, ctx: PairCtx, patch: Record<string, Json>): BatchOp => ({
  op: 'merge', coll, id: slipId(pairId, ctx.me),
  patch: { v: 1, kind: 'slip', pairId, ...patch }, opts: { private: true },
});

function partData<T>(pairId: string, ctx: PairCtx, body: T, teaser: string | undefined, base: {
  sealedAt: number; terms: PairTerms; editedAt?: number }): Json {
  const data: Record<string, Json> = {
    v: 1, kind: 'part', sealed: true, pairId, by: ctx.me, body: body as Json,
    sealedAt: base.sealedAt, terms: base.terms as unknown as Json,
  };
  if (teaser) data.teaser = teaser;
  if (base.editedAt !== undefined) data.editedAt = base.editedAt;
  return data;
}

export function planSaveDraft<T>(coll: string, pairId: string, ctx: PairCtx, body: T | null): PairPlan {
  const patch: Record<string, Json> = body === null ? { draft: null, draftAt: null } : { draft: [body as Json], draftAt: ctx.now };
  return { kind: 'plain', ops: [slipMerge(coll, pairId, ctx, patch)] };
}

export function planEdit<T>(coll: string, pairId: string, snap: PairSnapshot<T>, ctx: PairCtx, body: T,
  o?: { teaser?: string }): PairPlan {
  const M = snap.mine;
  if (!M) throw new SealError('nothing-sealed');
  assertBodySize(body);
  const mine = derivePair(snap, ctx).mine;
  if (!mine || mine.locked) throw new SealError(mine?.removed ? 'removed' : 'already-open');
  const teaser = o && 'teaser' in o ? cleanTeaser(o.teaser) : M.data.teaser;
  return {
    kind: 'cas',
    ops: [
      { op: 'set', coll, id: partId(pairId, ctx.me), opts: { ifRev: M.rev },
        data: partData(pairId, ctx, body, teaser, { sealedAt: M.data.sealedAt, terms: M.data.terms, editedAt: ctx.now }) },
      gateTouch(coll, pairId, ctx, snap.gate?.rev ?? 0),
      slipMerge(coll, pairId, ctx, { draft: null, draftAt: null }), // the composer autosaved into the draft
    ],
  };
}

export function planSeal<T>(coll: string, pairId: string, snap: PairSnapshot<T>, ctx: PairCtx, body: T,
  o?: { teaser?: string }): PairPlan {
  assertBodySize(body);
  const M = snap.mine;
  if (M) {
    if (M.data.removedAt !== undefined) throw new SealError('removed');
    return planEdit(coll, pairId, snap, ctx, body, o); // unlocked → an edit; locked → 'already-open'
  }
  return {
    kind: 'plain',
    ops: [
      { op: 'set', coll, id: partId(pairId, ctx.me),
        data: partData(pairId, ctx, body, cleanTeaser(o?.teaser), { sealedAt: ctx.now, terms: termsFrom(ctx.defaults) }) },
      gateTouch(coll, pairId, ctx),
      slipMerge(coll, pairId, ctx, { draft: null, draftAt: null }),
    ],
  };
}

export function planUnsend<T>(coll: string, pairId: string, snap: PairSnapshot<T>, ctx: PairCtx): PairPlan {
  const M = snap.mine;
  if (!M) throw new SealError('nothing-sealed');
  const mine = derivePair(snap, ctx).mine;
  if (!mine || mine.locked) throw new SealError(mine?.removed ? 'removed' : 'already-open');
  const back = M.data.body === undefined ? null : [M.data.body as Json];
  return {
    kind: 'cas',
    ops: [
      { op: 'del', coll, id: partId(pairId, ctx.me), opts: { ifRev: M.rev } },
      gateTouch(coll, pairId, ctx, snap.gate?.rev ?? 0),
      slipMerge(coll, pairId, ctx, { draft: back, draftAt: ctx.now }),
    ],
  };
}

export function planRelease<T>(coll: string, pairId: string, snap: PairSnapshot<T>, ctx: PairCtx): PairPlan {
  const M = snap.mine;
  if (!M) throw new SealError('nothing-sealed');
  if (M.data.removedAt !== undefined) throw new SealError('removed');
  if (typeof M.data.releasedAt === 'number') return { kind: 'noop', ops: [] };
  return {
    kind: 'plain',
    ops: [
      { op: 'merge', coll, id: partId(pairId, ctx.me), patch: { releasedAt: ctx.now } },
      gateTouch(coll, pairId, ctx),
    ],
  };
}

/** "Delete for both". Only once my part is locked; while it is still unlocked the hook unsends instead. */
export function planRemove<T>(coll: string, pairId: string, snap: PairSnapshot<T>, ctx: PairCtx): PairPlan {
  const M = snap.mine;
  if (!M) throw new SealError('nothing-sealed');
  if (M.data.removedAt !== undefined) return { kind: 'noop', ops: [] };
  const mine = derivePair(snap, ctx).mine;
  if (!mine?.locked) return planUnsend(coll, pairId, snap, ctx);
  return {
    kind: 'plain',
    ops: [
      { op: 'merge', coll, id: partId(pairId, ctx.me), patch: { body: null, teaser: null, removedAt: ctx.now } },
      gateTouch(coll, pairId, ctx),
    ],
  };
}

export function planMarkSeen<T>(coll: string, pairId: string, snap: PairSnapshot<T>, ctx: PairCtx): PairPlan {
  if (typeof snap.slip?.data.seenAt === 'number') return { kind: 'noop', ops: [] };
  const theirs = derivePair(snap, ctx).theirs;
  if (!theirs || (!theirs.via && !theirs.removed)) return { kind: 'noop', ops: [] };
  return { kind: 'plain', ops: [slipMerge(coll, pairId, ctx, { seenAt: ctx.now })] };
}

// ------------------------------------------------------------------------------------------ compare-and-set

/** What the compare-and-set procedure needs from the outside world; the hook and the tests both provide it. */
export interface PairIO<T> {
  snapshot(): PairSnapshot<T>;
  ctx(): PairCtx;
  online(): boolean;
  /** resolves when queued writes are confirmed; rejects (OfflineError) when they cannot be */
  flush(): Promise<void>;
  /** reloads the collection from the server */
  load(): Promise<void>;
  /** sends one batch; rejects with an error named ConflictError or OfflineError */
  send(ops: BatchOp[]): Promise<void>;
}

const named = (e: unknown, name: string): boolean => e instanceof Error && e.name === name;
export const MAX_CAS_ATTEMPTS = 3;

/** Spec 4.2: flush if my part is pending, re-derive, send; on a conflict reload and try again, three times. */
export async function runCompareAndSet<T>(io: PairIO<T>, plan: (snap: PairSnapshot<T>, ctx: PairCtx) => PairPlan): Promise<void> {
  if (!io.online()) {
    plan(io.snapshot(), io.ctx()); // surface 'nothing-sealed' / 'already-open' before 'offline'
    throw new SealError('offline');
  }
  const mine = io.snapshot().mine;
  if (mine && (mine.pending || mine.rev === 0)) {
    try { await io.flush(); } catch (e) {
      if (e instanceof SealError) throw e;
      throw new SealError('offline');
    }
  }
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
    const planned = plan(io.snapshot(), io.ctx());
    if (planned.kind === 'noop') return;
    try {
      await io.send(planned.ops);
      return;
    } catch (e) {
      if (named(e, 'OfflineError')) throw new SealError('offline');
      if (!named(e, 'ConflictError')) throw e;
      try { await io.load(); } catch { throw new SealError('offline'); }
    }
  }
  throw new SealError('busy');
}

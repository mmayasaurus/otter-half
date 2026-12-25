// Rewards: one shared couple wallet (Shells, Pearls, Bond XP), idempotent grants with daily caps, safe spending,
// a compact ledger, and a "reward granted" event the shell can animate.
//
// Documents
//   core.wallet/wallet            { shells, pearls, xp }                     changed only with atomic increments
//   core.caps/<memberId>          CapCounter: that member's Shells today     written only by that member
//   core.grants/<safeId(key)>     { key, by, feature, reason, at, … }        created with compare-and-set (ifRev 0)
//   core.ledger.<YYYY-MM>/<id>    LedgerData                                 grants summed per day+member+feature+reason
import { useEffect, useMemo, useRef } from 'react';
import { ConflictError, OfflineError, db, newId, now, useCollection, useDoc, useSession } from '@/core/sdk';
import type { BatchOp, Json } from '@/core/sdk';
import { day, useToday } from './clock';
import { addMonths } from './day';
import type { DayKey } from './day';
import { fieldKey, ownedId, safeId } from './ids';
import { levelFor, levelInfo } from './levels';
import { DEFAULT_CAPS, cleanAmount, counterFor, planGrant, remainingToday } from './rewards.logic';
import type { CapCounter, RewardCaps } from './rewards.logic';
import * as who from './who';

const WALLET = 'core.wallet';
const WALLET_ID = 'wallet';
const CAPS = 'core.caps';
const GRANTS = 'core.grants';
const ledgerShard = (month: string): string => `core.ledger.${month}`;

export interface GrantRequest {
  /** Feature id the reward comes from. */
  feature: string;
  /** Short human reason, shown in the ledger: "Won a game". */
  reason: string;
  shells?: number;
  /** Only for things the two did together. */
  pearls?: number;
  /** Bond XP. Default: shells + 10 × pearls (of what was actually granted). */
  xp?: number;
  /** Idempotency key: the same key pays out once per Raft, ever. Use '<feature>:<thing-id>'. */
  key?: string;
  /** One-off milestone payout: skips the daily caps. Only honoured together with a key. */
  uncapped?: boolean;
}

export interface GrantReceipt {
  /** Amounts actually granted after daily caps (all 0 for a duplicate key). */
  shells: number;
  pearls: number;
  xp: number;
  /** The key had already been paid — nothing was granted. */
  duplicate: boolean;
  /** The daily caps reduced the Shells ("resting until morning"). */
  capped: boolean;
  /** Offline with a key: the amounts are held on this phone and paid out when the connection returns. */
  queued: boolean;
  /** Set when this grant took the couple to a new Bond level, as far as this phone can tell. */
  levelUp: { from: number; to: number } | null;
}

export interface SpendRequest {
  feature: string;
  reason: string;
  shells?: number;
  pearls?: number;
}

export interface RewardEvent extends GrantRequest {
  shells: number;
  pearls: number;
  xp: number;
  capped: boolean;
  levelUp: { from: number; to: number } | null;
  /** Who earned it (always the member on this phone). */
  by: string;
  at: number;
}

export interface SpendEvent {
  feature: string;
  reason: string;
  shells: number;
  pearls: number;
  by: string;
  at: number;
}

export interface WalletData {
  shells: number;
  pearls: number;
  xp: number;
}

export interface Wallet extends WalletData {
  /** Bond level (starts at 1). */
  level: number;
  /** 0 … 1 through the current level. */
  levelProgress: number;
  xpIntoLevel: number;
  xpForNext: number;
  /** True until the wallet has been read from the local cache. */
  loading: boolean;
}

/** One ledger line (`core.ledger.<YYYY-MM>`). Grants with the same day, member, feature and reason share a line. */
export interface LedgerData {
  kind: 'grant' | 'spend';
  /** Member id. */
  by: string;
  feature: string;
  reason: string;
  day: DayKey;
  /** Latest time this line was added to. */
  at: number;
  /** Shells in (positive) or out (negative). */
  shells: number;
  pearls: number;
  xp: number;
  /** How many grants this line sums up (1 for a spend). */
  n: number;
}

export interface LedgerEntry extends LedgerData {
  id: string;
}

// ---------------------------------------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------------------------------------

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function walletOf(raw: unknown): WalletData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { shells: Math.max(0, num(r.shells)), pearls: Math.max(0, num(r.pearls)), xp: Math.max(0, num(r.xp)) };
}

function clipText(text: string, max: number): string {
  const clean = String(text ?? '').trim();
  return clean.length > max ? clean.slice(0, max) : clean;
}

let caps: RewardCaps = DEFAULT_CAPS;
const grantListeners = new Set<(event: RewardEvent) => void>();
const spendListeners = new Set<(event: SpendEvent) => void>();

function emit<T>(listeners: Set<(event: T) => void>, event: T): void {
  listeners.forEach((fn) => {
    try {
      fn(event);
    } catch (error) {
      console.error('[rewards] a listener threw', error);
    }
  });
}

// Shells already promised to grants that are still on their way to the server, so that several grants fired in
// the same moment cannot each see the full daily room.
const inFlight: { feature: string; shells: number }[] = [];
// Keys this phone is paying out right now (a second call with the same key waits for the first).
const paying = new Map<string, Promise<GrantReceipt>>();

function counterWithInFlight(memberId: string, today: DayKey): CapCounter {
  const base = counterFor(db.get<CapCounter>(CAPS, memberId)?.data, today);
  if (inFlight.length === 0) return base;
  const f = { ...base.f };
  let total = base.total;
  for (const hold of inFlight) {
    f[hold.feature] = cleanAmount(f[hold.feature]) + hold.shells;
    total += hold.shells;
  }
  return { day: today, total, f };
}

function receipt(partial: Partial<GrantReceipt>): GrantReceipt {
  return { shells: 0, pearls: 0, xp: 0, duplicate: false, capped: false, queued: false, levelUp: null, ...partial };
}

async function loadQuietly(coll: string): Promise<void> {
  try {
    await db.load(coll);
  } catch {
    /* offline with a cold cache: carry on with what is there */
  }
}

interface Paid {
  shells: number;
  pearls: number;
  xp: number;
  counted: number;
}

function buildOps(memberId: string, req: GrantRequest, paid: Paid, today: DayKey, at: number): BatchOp[] {
  const ops: BatchOp[] = [];
  if (paid.shells) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'shells', by: paid.shells });
  if (paid.pearls) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'pearls', by: paid.pearls });
  if (paid.xp) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'xp', by: paid.xp });

  if (paid.counted > 0) {
    const stored = db.get<CapCounter>(CAPS, memberId)?.data;
    const feature = fieldKey(req.feature);
    if (stored && stored.day === today) {
      ops.push({ op: 'inc', coll: CAPS, id: memberId, field: 'total', by: paid.counted });
      ops.push({ op: 'inc', coll: CAPS, id: memberId, field: `f.${feature}`, by: paid.counted });
    } else {
      ops.push({ op: 'set', coll: CAPS, id: memberId, data: { day: today, total: paid.counted, f: { [feature]: paid.counted } } });
    }
  }

  if (paid.shells || paid.pearls || paid.xp) {
    const reason = clipText(req.reason, 80) || 'Reward';
    const coll = ledgerShard(today.slice(0, 7));
    const id = ownedId(memberId, `${today}|${req.feature}|${reason}`);
    ops.push({ op: 'merge', coll, id, patch: { kind: 'grant', by: memberId, feature: req.feature, reason, day: today, at } });
    if (paid.shells) ops.push({ op: 'inc', coll, id, field: 'shells', by: paid.shells });
    if (paid.pearls) ops.push({ op: 'inc', coll, id, field: 'pearls', by: paid.pearls });
    if (paid.xp) ops.push({ op: 'inc', coll, id, field: 'xp', by: paid.xp });
    ops.push({ op: 'inc', coll, id, field: 'n', by: 1 });
  }
  return ops;
}

// ----- offline outbox for keyed grants ------------------------------------------------------------------

interface Held {
  req: GrantRequest;
  at: number;
}

let heldFor: string | null = null;
let held: Held[] = [];
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;

function storageKey(): string | null {
  const s = who.space();
  const m = who.meOrNull();
  return s && m ? `oh.rewards.held.${s.id}.${m.id}` : null;
}

function loadHeld(): void {
  const key = storageKey();
  if (key === heldFor) return;
  heldFor = key;
  held = [];
  if (!key) return;
  try {
    const raw = globalThis.localStorage?.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      held = parsed.filter((h): h is Held => Boolean(h && typeof h === 'object' && typeof (h as Held).req?.key === 'string'));
    }
  } catch {
    /* unreadable storage: start empty */
  }
}

function saveHeld(): void {
  if (!heldFor) return;
  try {
    if (held.length) globalThis.localStorage?.setItem(heldFor, JSON.stringify(held.slice(-200)));
    else globalThis.localStorage?.removeItem(heldFor);
  } catch {
    /* storage unavailable: the grants stay in memory for this session */
  }
}

function scheduleRetry(): void {
  if (retryTimer || held.length === 0) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flushHeld();
  }, 20_000);
}

function hold(req: GrantRequest, at: number): void {
  loadHeld();
  if (!held.some((h) => h.req.key === req.key)) held.push({ req, at });
  saveHeld();
  scheduleRetry();
}

/** Try to pay out grants that were made offline. Safe to call at any time. */
function flushHeld(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    loadHeld();
    if (!who.meOrNull()) return;
    for (const item of [...held]) {
      try {
        await payKeyed(item.req, false);
      } catch (error) {
        if (error instanceof OfflineError) break; // still no connection: keep everything and try later
        console.warn('[rewards] dropped a held grant the server refused', error);
      }
      held = held.filter((h) => h !== item);
      saveHeld();
    }
  })().finally(() => {
    flushing = null;
    scheduleRetry();
  });
  return flushing;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flushHeld());
}

// ----- paying --------------------------------------------------------------------------------------------

function finish(memberId: string, req: GrantRequest, paid: Paid, capped: boolean, xpBefore: number, at: number): GrantReceipt {
  const from = levelFor(xpBefore);
  const to = levelFor(xpBefore + paid.xp);
  const levelUp = to > from ? { from, to } : null;
  if (paid.shells || paid.pearls || paid.xp) {
    emit(grantListeners, { ...req, shells: paid.shells, pearls: paid.pearls, xp: paid.xp, capped, levelUp, by: memberId, at });
  }
  return receipt({ shells: paid.shells, pearls: paid.pearls, xp: paid.xp, capped, levelUp });
}

/** Pay a keyed grant: the claim document and the payout are one all-or-nothing batch guarded by ifRev 0. */
async function payKeyed(req: GrantRequest, holdWhenOffline: boolean): Promise<GrantReceipt> {
  const key = req.key as string;
  const running = paying.get(key);
  if (running) {
    await running.catch(() => undefined);
    return receipt({ duplicate: true });
  }
  const claimId = safeId(key);
  if (db.get(GRANTS, claimId)) return receipt({ duplicate: true });

  const task = (async (): Promise<GrantReceipt> => {
    const member = who.me();
    const today = day.today();
    const at = now();
    const plan = planGrant(
      { ...req, feature: fieldKey(req.feature), uncapped: Boolean(req.uncapped) },
      counterWithInFlight(member.id, today),
      today,
      caps,
    );
    const holdEntry = { feature: fieldKey(req.feature), shells: plan.counted };
    const xpBefore = walletOf(db.get(WALLET, WALLET_ID)?.data).xp;
    const claim: Json = {
      key,
      by: member.id,
      feature: req.feature,
      reason: clipText(req.reason, 80),
      at,
      shells: plan.shells,
      pearls: plan.pearls,
      xp: plan.xp,
    };
    const ops: BatchOp[] = [
      { op: 'set', coll: GRANTS, id: claimId, data: claim, opts: { ifRev: 0 } },
      ...buildOps(member.id, req, plan, today, at),
    ];
    inFlight.push(holdEntry);
    try {
      await db.batch(ops);
    } catch (error) {
      if (error instanceof ConflictError) return receipt({ duplicate: true });
      if (error instanceof OfflineError && holdWhenOffline) {
        hold(req, at);
        return receipt({ shells: plan.shells, pearls: plan.pearls, xp: plan.xp, capped: plan.capped, queued: true });
      }
      throw error;
    } finally {
      inFlight.splice(inFlight.indexOf(holdEntry), 1);
    }
    return finish(member.id, req, plan, plan.capped, xpBefore, at);
  })();
  paying.set(key, task);
  try {
    return await task;
  } finally {
    paying.delete(key);
  }
}

async function payPlain(req: GrantRequest): Promise<GrantReceipt> {
  const member = who.me();
  const today = day.today();
  const at = now();
  const plan = planGrant({ ...req, feature: fieldKey(req.feature), uncapped: false }, counterWithInFlight(member.id, today), today, caps);
  if (!plan.shells && !plan.pearls && !plan.xp) return receipt({ capped: plan.capped });
  const xpBefore = walletOf(db.get(WALLET, WALLET_ID)?.data).xp;
  // No compare-and-set here: the write is applied locally at once and queued, so it also works offline.
  await db.batch(buildOps(member.id, req, plan, today, at));
  return finish(member.id, req, plan, plan.capped, xpBefore, at);
}

async function grant(req: GrantRequest): Promise<GrantReceipt> {
  who.me(); // fail early and clearly when nobody is signed in
  if (!req || typeof req.feature !== 'string' || !req.feature) throw new Error('rewards.grant needs a feature id');
  await Promise.all([loadQuietly(CAPS), loadQuietly(WALLET)]);
  loadHeld();
  if (held.length) void flushHeld();
  const key = typeof req.key === 'string' && req.key.trim() ? req.key.trim() : undefined;
  if (!key) return payPlain({ ...req, key: undefined, uncapped: false });
  if (held.some((h) => h.req.key === key)) return receipt({ duplicate: true });
  return payKeyed({ ...req, key }, true);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function spend(req: SpendRequest): Promise<boolean> {
  const member = who.me();
  const shells = cleanAmount(req.shells);
  const pearls = cleanAmount(req.pearls);
  if (shells === 0 && pearls === 0) return true;
  await loadQuietly(WALLET);

  let lastConflict: unknown = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    let doc = db.get<WalletData>(WALLET, WALLET_ID);
    if (doc?.pending) {
      // Unconfirmed local earnings must reach the server first, or the balance we check would not be the real one.
      await Promise.race([db.flush(), wait(4000)]);
      doc = db.get<WalletData>(WALLET, WALLET_ID);
      if (doc?.pending) throw new OfflineError('Spending needs a connection');
    }
    const wallet = walletOf(doc?.data);
    if (!doc || wallet.shells < shells || wallet.pearls < pearls) return false;

    const at = now();
    const today = day.today();
    const ops: BatchOp[] = [
      // The guard: this batch applies only if nobody has touched the wallet since we looked at it.
      { op: 'merge', coll: WALLET, id: WALLET_ID, patch: { spentAt: at }, opts: { ifRev: doc.rev } },
    ];
    if (shells) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'shells', by: -shells });
    if (pearls) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'pearls', by: -pearls });
    const line: LedgerData = {
      kind: 'spend',
      by: member.id,
      feature: req.feature,
      reason: clipText(req.reason, 80) || 'Spent',
      day: today,
      at,
      shells: -shells,
      pearls: -pearls,
      xp: 0,
      n: 1,
    };
    ops.push({ op: 'set', coll: ledgerShard(today.slice(0, 7)), id: newId(), data: line as unknown as Json });
    try {
      await db.batch(ops);
      emit(spendListeners, { feature: req.feature, reason: line.reason, shells, pearls, by: member.id, at });
      return true;
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
      lastConflict = error;
      await wait(60 * (attempt + 1)); // let the newer wallet arrive, then look again
    }
  }
  throw lastConflict instanceof Error ? lastConflict : new ConflictError();
}

export const rewards = {
  /**
   * Add Shells / Pearls / Bond XP to the couple's wallet. Resolves with the amounts actually granted after the
   * daily caps. With a `key` the payout happens once per Raft, ever — also when both phones fire at once.
   */
  grant,
  /**
   * Take Shells / Pearls out of the wallet. Resolves false when the couple cannot afford it (nothing is taken).
   * Needs the server: rejects with OfflineError when offline.
   */
  spend,
  /** Can the couple afford this right now (from the local cache)? */
  canAfford(cost: { shells?: number; pearls?: number }): boolean {
    const wallet = walletOf(db.get(WALLET, WALLET_ID)?.data);
    return wallet.shells >= cleanAmount(cost.shells) && wallet.pearls >= cleanAmount(cost.pearls);
  },
  /** The wallet as this phone knows it right now. */
  wallet(): WalletData {
    return walletOf(db.get(WALLET, WALLET_ID)?.data);
  },
  /** Shells the signed-in member can still earn today, from one feature (or overall when omitted). */
  remaining(feature?: string): number {
    const member = who.meOrNull();
    if (!member) return 0;
    const room = remainingToday(counterWithInFlight(member.id, day.today()), day.today(), fieldKey(feature ?? ''), caps);
    return feature ? room.shells : room.total;
  },
  /** Called after every grant made on this phone that paid something. Returns an unsubscribe function. */
  onGranted(listener: (event: RewardEvent) => void): () => void {
    grantListeners.add(listener);
    return () => {
      grantListeners.delete(listener);
    };
  },
  /** Called after every successful spend made on this phone. Returns an unsubscribe function. */
  onSpent(listener: (event: SpendEvent) => void): () => void {
    spendListeners.add(listener);
    return () => {
      spendListeners.delete(listener);
    };
  },
  /** Pay out grants that were made offline, if any. Runs by itself; exposed for "sync now" buttons and tests. */
  flush: flushHeld,
  /** The daily caps in force. */
  caps(): RewardCaps {
    return caps;
  },
  /** Replace the daily caps (tuning and tests). Returns the previous caps. */
  configure(next: Partial<RewardCaps>): RewardCaps {
    const previous = caps;
    caps = { ...caps, ...next };
    return previous;
  },
};

/** Run `listener` for every reward granted on this phone while the component is mounted (to animate it). */
export function useRewardGranted(listener: (event: RewardEvent) => void): void {
  const latest = useRef(listener);
  useEffect(() => {
    latest.current = listener;
  });
  useEffect(() => rewards.onGranted((event) => latest.current(event)), []);
}

/** The couple's shared wallet and Bond level, live. */
export function useWallet(): Wallet {
  const { data, loading } = useDoc<WalletData>(WALLET, WALLET_ID);
  return useMemo(() => {
    const wallet = walletOf(data);
    const info = levelInfo(wallet.xp);
    return {
      ...wallet,
      level: info.level,
      levelProgress: info.progress,
      xpIntoLevel: info.xpIntoLevel,
      xpForNext: info.xpForNext,
      loading,
    };
  }, [data, loading]);
}

/** Shells the signed-in member can still earn today from `feature` (or overall); `resting` once that is 0. */
export function useDailyRoom(feature?: string): { shells: number; resting: boolean } {
  const memberId = useSession().me?.id;
  const today = useToday();
  const { data } = useDoc<CapCounter>(CAPS, memberId);
  return useMemo(() => {
    const room = remainingToday(data, today, fieldKey(feature ?? ''), caps);
    const shells = feature ? room.shells : room.total;
    return { shells, resting: shells <= 0 };
  }, [data, today, feature]);
}

/** Recent ledger lines (this month and last), newest first. */
export function useLedger(limit = 50): { entries: LedgerEntry[]; loading: boolean } {
  const today = useToday();
  const month = today.slice(0, 7);
  const current = useCollection<LedgerData>(ledgerShard(month));
  const previous = useCollection<LedgerData>(ledgerShard(addMonths(month, -1)));
  return useMemo(() => {
    const entries = [...current.docs, ...previous.docs]
      .filter((doc) => doc.data && typeof doc.data === 'object')
      .map((doc) => ({
        id: doc.id,
        kind: doc.data.kind === 'spend' ? ('spend' as const) : ('grant' as const),
        by: String(doc.data.by ?? doc.createdBy),
        feature: String(doc.data.feature ?? ''),
        reason: String(doc.data.reason ?? ''),
        day: String(doc.data.day ?? ''),
        at: num(doc.data.at) || doc.updatedAt,
        shells: num(doc.data.shells),
        pearls: num(doc.data.pearls),
        xp: num(doc.data.xp),
        n: num(doc.data.n) || 1,
      }))
      .sort((a, b) => b.at - a.at)
      .slice(0, Math.max(0, limit));
    return { entries, loading: current.loading || previous.loading };
  }, [current.docs, previous.docs, current.loading, previous.loading, limit]);
}

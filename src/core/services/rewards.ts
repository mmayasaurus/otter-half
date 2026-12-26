// Rewards: one shared couple wallet (Shells, Pearls, Bond XP), idempotent grants with daily caps, safe spending,
// a compact ledger, and a "reward granted" event the shell can animate.
//
// Documents
//   core.wallet/wallet            { shells, pearls, xp }                     changed only with atomic increments
//   core.caps/<memberId>          CapCounter: that member's Shells today     written only by that member
//   core.grants/<safeId(key)>     KeyRecord: a paid keyed grant              created with compare-and-set (ifRev 0)
//   core.spends/<safeId(key)>     KeyRecord: a paid keyed spend              created with compare-and-set (ifRev 0)
//   core.ledger.<YYYY-MM>/<id>    LedgerData (UTC month)                     grants summed per day+member+feature+reason
//
// The sync engine shows every write in db.get() at once, compare-and-set ones included (and rolls a refused one
// back). So the caps document already counts grants that are still on their way to the server, and several grants
// fired in the same moment share the remaining room without any extra bookkeeping here.
import { useEffect, useMemo, useRef } from 'react';
import { ConflictError, OfflineError, db, newId, now, session, useCollection, useDoc, useSession } from '@/core/sdk';
import type { BatchOp, Doc, Json } from '@/core/sdk';
import { day, useToday } from './clock';
import { addMonths, utcMonth } from './day';
import type { DayKey } from './day';
import { fieldKey, ownedId, safeId } from './ids';
import { levelFor, levelInfo } from './levels';
import { loadQuietly } from './load';
import { DEFAULT_CAPS, cleanAmount, counterFor, planGrant, remainingToday } from './rewards.logic';
import type { CapCounter, RewardCaps } from './rewards.logic';
import * as who from './who';

const WALLET = 'core.wallet';
const WALLET_ID = 'wallet';
const CAPS = 'core.caps';
const GRANTS = 'core.grants';
const SPENDS = 'core.spends';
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
  /**
   * The feature shows this reward itself, so the app stays silent about the amounts (no toast, sound or burst). Only
   * passed on to the "reward granted" event; the payout is the same.
   */
  quiet?: boolean;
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
  /**
   * Paid once: asking again with the same key resolves true without taking anything, also after a crash and from
   * the other phone. Use '<feature>:<purchase-id>', a new one for every purchase.
   */
  key?: string;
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

/** What is remembered about a keyed grant or spend. */
interface KeyRecord {
  key: string;
  by: string;
  feature: string;
  reason: string;
  at: number;
  shells: number;
  pearls: number;
  xp: number;
  /** Grants: the earner's local day, and how many Shells counted towards that day's caps. */
  day?: DayKey;
  counted?: number;
  /** Set once it has been taken back (rewards.revoke) or given back (rewards.refund). */
  undoneAt?: number;
  undoneBy?: string;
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

// Keys this phone is paying out right now (a second call with the same key waits for the first).
const paying = new Map<string, Promise<GrantReceipt>>();

function counterToday(memberId: string, today: DayKey): CapCounter {
  return counterFor(db.get<CapCounter>(CAPS, memberId)?.data, today);
}

function receipt(partial: Partial<GrantReceipt>): GrantReceipt {
  return { shells: 0, pearls: 0, xp: 0, duplicate: false, capped: false, queued: false, levelUp: null, ...partial };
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
    const coll = ledgerShard(utcMonth(at));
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

/** Pick up grants held by an earlier run of the app: when the session is ready and when the network returns. */
function resumeHeld(): void {
  if (!who.meOrNull()) return;
  loadHeld();
  if (held.length) void flushHeld();
}

session.subscribe(resumeHeld);
if (typeof window !== 'undefined') {
  window.addEventListener('online', resumeHeld);
  resumeHeld();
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
      counterToday(member.id, today),
      today,
      caps,
    );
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
      day: today,
      counted: plan.counted,
    };
    const ops: BatchOp[] = [
      { op: 'set', coll: GRANTS, id: claimId, data: claim, opts: { ifRev: 0 } },
      ...buildOps(member.id, req, plan, today, at),
    ];
    try {
      await db.batch(ops);
    } catch (error) {
      if (error instanceof ConflictError) return receipt({ duplicate: true });
      if (error instanceof OfflineError && holdWhenOffline) {
        hold(req, at);
        return receipt({ shells: plan.shells, pearls: plan.pearls, xp: plan.xp, capped: plan.capped, queued: true });
      }
      throw error;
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
  const plan = planGrant({ ...req, feature: fieldKey(req.feature), uncapped: false }, counterToday(member.id, today), today, caps);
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

function noNetwork(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * The wallet once every local change to it has been confirmed: unconfirmed earnings must reach the server first,
 * or the balance we check would not be the real one.
 */
async function confirmedWallet(): Promise<Doc<WalletData> | undefined> {
  const giveUpAt = Date.now() + 5000;
  for (;;) {
    const doc = db.get<WalletData>(WALLET, WALLET_ID);
    if (!doc?.pending) return doc;
    const left = giveUpAt - Date.now();
    if (left <= 0 || noNetwork()) throw new OfflineError('Spending needs a connection');
    await Promise.race([db.flush(), wait(left)]);
  }
}

/** A guarded touch of the wallet: the whole batch applies only if nobody changed it since `doc` was read. */
function walletGuard(doc: Doc<WalletData>, at: number): BatchOp {
  return { op: 'merge', coll: WALLET, id: WALLET_ID, patch: { spentAt: at }, opts: { ifRev: doc.rev } };
}

function ledgerLine(line: Pick<LedgerData, 'kind' | 'feature' | 'reason' | 'shells' | 'pearls' | 'xp'>, by: string, at: number): BatchOp {
  const data: LedgerData = { ...line, by, day: day.today(), at, n: 1 };
  return { op: 'set', coll: ledgerShard(utcMonth(at)), id: newId(), data: data as unknown as Json };
}

/** Run `attempt` again when the other phone changed something in between. */
async function untilSettled<T>(attempt: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await attempt();
    } catch (error) {
      if (!(error instanceof ConflictError) || i >= 4) throw error;
      await wait(60 * (i + 1)); // let the newer documents arrive, then look again
    }
  }
}

/** One at a time per document on this phone: a repeat first waits for the call that is under way. */
const settling = new Map<string, Promise<unknown>>();

async function oneAtATime<T>(id: string, run: () => Promise<T>): Promise<T> {
  while (settling.has(id)) await settling.get(id)?.catch(() => undefined);
  const task = run();
  settling.set(id, task);
  try {
    return await task;
  } finally {
    settling.delete(id);
  }
}

/**
 * The claim or receipt for a key. When this phone does not know it the server is asked, every time: the answer to an
 * earlier call may have been lost on the way, and then the record exists there and not here.
 */
async function findRecord(coll: string, id: string): Promise<Doc<KeyRecord> | undefined> {
  const cached = db.get<KeyRecord>(coll, id);
  if (cached) return cached;
  if (noNetwork() || !(await db.refresh(coll))) throw new OfflineError('This needs a connection');
  return db.get<KeyRecord>(coll, id);
}

async function spend(req: SpendRequest): Promise<boolean> {
  const member = who.me();
  const shells = cleanAmount(req.shells);
  const pearls = cleanAmount(req.pearls);
  if (shells === 0 && pearls === 0) return true;
  const key = typeof req.key === 'string' && req.key.trim() ? req.key.trim() : null;
  const receiptId = key ? safeId(key) : null;
  const reason = clipText(req.reason, 80) || 'Spent';

  const pay = async (): Promise<boolean> => {
    // Has this key been paid already? Then the answer stays the same, whatever is in the purse now.
    const before = receiptId ? await findRecord(SPENDS, receiptId) : undefined;
    if (before) return !before.data.undoneAt;
    await loadQuietly(WALLET);
    return untilSettled(async () => {
      const known = receiptId ? db.get<KeyRecord>(SPENDS, receiptId) : undefined;
      if (known) return !known.data.undoneAt; // the other phone paid for it a moment ago
      const doc = await confirmedWallet();
      const wallet = walletOf(doc?.data);
      if (!doc || wallet.shells < shells || wallet.pearls < pearls) return false;

      const at = now();
      const ops: BatchOp[] = [];
      if (key && receiptId) {
        const record: KeyRecord = { key, by: member.id, feature: req.feature, reason, at, shells, pearls, xp: 0 };
        ops.push({ op: 'set', coll: SPENDS, id: receiptId, data: record as unknown as Json, opts: { ifRev: 0 } });
      }
      ops.push(walletGuard(doc, at));
      if (shells) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'shells', by: -shells });
      if (pearls) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'pearls', by: -pearls });
      ops.push(ledgerLine({ kind: 'spend', feature: req.feature, reason, shells: -shells, pearls: -pearls, xp: 0 }, member.id, at));
      await db.batch(ops);
      emit(spendListeners, { feature: req.feature, reason, shells, pearls, by: member.id, at });
      return true;
    });
  };
  return receiptId ? oneAtATime(`spend ${receiptId}`, pay) : pay();
}

/** Give back what the spend with this key took: once, outside the daily caps, without XP. */
async function refund(key: string): Promise<boolean> {
  const member = who.me();
  const id = safeId(key.trim());
  return oneAtATime(`spend ${id}`, async () => {
    if (!(await findRecord(SPENDS, id))) return false;
    return untilSettled(async () => {
      const paid = db.get<KeyRecord>(SPENDS, id);
      if (!paid || paid.data.undoneAt) return false;
      const { shells, pearls, feature, reason } = paid.data;
      const at = now();
      const ops: BatchOp[] = [{ op: 'merge', coll: SPENDS, id, patch: { undoneAt: at, undoneBy: member.id }, opts: { ifRev: paid.rev } }];
      if (shells) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'shells', by: shells });
      if (pearls) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'pearls', by: pearls });
      ops.push(ledgerLine({ kind: 'grant', feature, reason: clipText(`Given back: ${reason}`, 80), shells, pearls, xp: 0 }, member.id, at));
      await db.batch(ops);
      return true;
    });
  });
}

/**
 * Take back the grant made with this key (for undo): once, and never more than is still in the purse. The key stays
 * used, and a member's own Shells of today are free to be earned again.
 */
async function revoke(key: string): Promise<boolean> {
  const member = who.me();
  const id = safeId(key.trim());
  loadHeld();
  if (held.some((h) => h.req.key === key.trim())) {
    held = held.filter((h) => h.req.key !== key.trim()); // never reached the server: just forget it
    saveHeld();
    await flushing; // it may be on its way out right now; then the claim is there and is taken back below
    if (!db.get(GRANTS, id)) return true;
  }
  await paying.get(key.trim())?.catch(() => undefined);
  return oneAtATime(`grant ${id}`, async () => {
    if (!(await findRecord(GRANTS, id))) return false;
    await loadQuietly(WALLET);
    return untilSettled(async () => {
      const claim = db.get<KeyRecord>(GRANTS, id);
      if (!claim || claim.data.undoneAt) return false;
      const doc = await confirmedWallet();
      if (!doc) return false;
      const wallet = walletOf(doc.data);
      const shells = Math.min(num(claim.data.shells), wallet.shells);
      const pearls = Math.min(num(claim.data.pearls), wallet.pearls);
      const xp = Math.min(num(claim.data.xp), wallet.xp);
      const at = now();
      const ops: BatchOp[] = [
        { op: 'merge', coll: GRANTS, id, patch: { undoneAt: at, undoneBy: member.id }, opts: { ifRev: claim.rev } },
        walletGuard(doc, at),
      ];
      if (shells) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'shells', by: -shells });
      if (pearls) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'pearls', by: -pearls });
      if (xp) ops.push({ op: 'inc', coll: WALLET, id: WALLET_ID, field: 'xp', by: -xp });
      const { feature, reason, by } = claim.data;
      const today = day.today();
      const counted = num(claim.data.counted);
      if (counted > 0 && by === member.id && claim.data.day === today && counterToday(member.id, today).total >= counted) {
        ops.push({ op: 'inc', coll: CAPS, id: member.id, field: 'total', by: -counted });
        ops.push({ op: 'inc', coll: CAPS, id: member.id, field: `f.${fieldKey(feature)}`, by: -counted });
      }
      if (shells || pearls || xp) {
        ops.push(
          ledgerLine({ kind: 'spend', feature, reason: clipText(`Taken back: ${reason}`, 80), shells: -shells, pearls: -pearls, xp: -xp }, member.id, at),
        );
      }
      await db.batch(ops);
      return true;
    });
  });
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
  /**
   * Give back what the spend with this `key` took: once, outside the daily caps and without XP. Resolves true when
   * it was given back now, false when there was nothing (left) to give back. Needs the server, like spend.
   */
  refund,
  /**
   * Take back the grant made with this `key`, for undo: Shells, Pearls and XP, once, and never more than is still in
   * the purse. The key stays used. Resolves false when there was nothing (left) to take back. Needs the server.
   */
  revoke,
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
    const room = remainingToday(counterToday(member.id, day.today()), day.today(), fieldKey(feature ?? ''), caps);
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
  /**
   * True while a keyed grant, a refund or an undo is waiting for the server. The wallet already shows its amounts
   * then, but onGranted only fires once the server has agreed — so a growing wallet is this phone's own doing, not
   * the partner's.
   */
  busy(): boolean {
    return paying.size > 0 || settling.size > 0;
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
  useToday(); // re-render on a new day, so a new month is picked up
  const month = utcMonth(now());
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

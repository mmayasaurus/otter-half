// Granting (spec 4.1 to 4.5). The kit decides an amount and records it locally, which works offline; the platform's
// rewards service then moves the purse exactly once, because every payout carries a key.
import type { BatchOp } from '@/core/sdk';
import { PAIRS, REWARDS, SETTLE_WAIT_MS } from './config';
import { emit, on } from './bus';
import { levelForXp } from './curve';
import { check, warnOnce } from './guard';
import { grantId, pairDocId, tallyId } from './ids';
import { canonicalKey, computeGrant, computeOneOff, computePair, isPairKey, isRepeatable, oneOffDef, pairFields, previewFor, tallyFields } from './payout';
import { STRINGS, t } from './strings';
import { today } from './ports';
import {
  COLL, RAFT_DOC, claim, confirmed, deviceId, get, isOnline, isReady, me, meOrNull, members, now, op, partner, payOnce, purse, ready, wait,
  within, write,
} from './store';
import * as spending from './spend';
import type {
  GrantDoc, GrantRequest, MemberTally, PairDoc, PairHalf, PairHalfRequest, PairKey, PairSettlement, Preview, RaftTally, RepeatableKey,
  RewardKey, RewardReceipt, RewardsApi,
} from './types';

const LEVEL_KEY = 'milestone.bond.level';

function receipt(partial: Partial<RewardReceipt> & { grantId: string }): RewardReceipt {
  return { shells: 0, pearls: 0, bondXp: 0, duplicate: false, resting: false, ...partial };
}
const quietly = (quiet: boolean | undefined): { quiet?: true } => (quiet ? { quiet: true } : {});

// ----- the day's counters --------------------------------------------------------------------------------------

export const memberTally = (memberId: string, day: string): MemberTally | undefined => get(COLL.tally, tallyId(memberId, day));
export const raftTally = (day: string): RaftTally | undefined => get(COLL.tally, tallyId(RAFT_DOC, day));

// ----- grants ----------------------------------------------------------------------------------------------------

const REASON: Record<RepeatableKey, keyof typeof STRINGS> = {
  'care.checkin': 'reason.care', 'care.goal': 'reason.care', 'care.energised': 'reason.care',
  'ritual.question': 'reason.question', 'ritual.note': 'reason.keep', 'ritual.memory': 'reason.keep',
  'tool.use': 'reason.tool', 'play.finish': 'reason.play.finish', 'play.win': 'reason.play.win', 'play.best': 'reason.play.best',
  'quest.scene': 'reason.quest',
};

/** The short neutral phrase the wallet service writes in its own ledger. */
function reasonFor(doc: GrantDoc): string {
  if (isRepeatable(doc.key)) return t(REASON[doc.key]);
  if (doc.key === LEVEL_KEY) return t('reason.level', { n: doc.level ?? 0 });
  if (doc.key === 'first.try') return t('reason.first');
  if (doc.key === 'milestone.starter') return t('reason.starter');
  if (doc.key === 'milestone.paired') return t('reason.pairing');
  return t('reason.milestone');
}

function mirror(id: string, doc: GrantDoc, quiet: boolean | undefined): RewardReceipt {
  return receipt({
    grantId: id, shells: doc.shells, pearls: doc.pearls, bondXp: doc.bondXp, duplicate: true, resting: doc.resting === true, ...quietly(quiet),
  });
}

const paying = new Set<string>();
/** Is this phone moving the money of this record right now? (Repair leaves it alone then.) */
export const isPaying = (id: string): boolean => paying.has(id);

/** Move a recorded grant's money, then mark it. Any phone may repeat it: the service pays each key once. */
export async function payGrant(id: string, doc: GrantDoc): Promise<void> {
  paying.add(id);
  try {
    if (doc.shells || doc.pearls || doc.bondXp) {
      const paid = await payOnce({ moduleId: doc.moduleId, reason: reasonFor(doc), shells: doc.shells, pearls: doc.pearls, bondXp: doc.bondXp }, id);
      if (paid.queued) return; // the service holds it until the Raft is back; repair marks it afterwards
    }
    await write([op.merge(COLL.grants, id, { applied: true })]);
  } finally {
    paying.delete(id);
  }
}

const later = (what: string) => (error: unknown): void => console.warn(`[rewards] ${what}; it will be tried again`, error);

/** Record a grant and start its payout. No waiting between looking and writing, so a double tap finds the first. */
function record(req: GrantRequest, id: string, make: () => { doc: GrantDoc; counters: BatchOp[] }): RewardReceipt {
  const known = get(COLL.grants, id);
  if (known) return mirror(id, known, req.quiet);
  const { doc, counters } = make();
  const before = purse().xp;
  write([op.merge(COLL.grants, id, doc), ...counters]).catch(later('a grant was not recorded'));
  payGrant(id, doc).catch(later('a payout did not go through'));
  const from = levelForXp(before);
  const to = levelForXp(before + doc.bondXp);
  const result = receipt({
    grantId: id, shells: doc.shells, pearls: doc.pearls, bondXp: doc.bondXp, resting: doc.resting === true,
    ...(to > from ? { levelUp: { from, to } } : {}),
    ...(isOnline() ? {} : { pending: true }),
    ...quietly(req.quiet),
  });
  emit('grant', { req, receipt: result });
  return result;
}

function grantRepeatable(req: GrantRequest, key: RepeatableKey): RewardReceipt {
  const member = me();
  const day = today();
  return record(req, grantId(day, member.id, key, req.sourceId), () => {
    const def = REWARDS[key];
    const pay = computeGrant(def, memberTally(member.id, day), raftTally(day));
    const counters = Object.entries(tallyFields(def, pay)).map(([field, by]) => op.inc(COLL.tally, tallyId(member.id, day), field, by));
    if (pay.bondXp) counters.push(op.inc(COLL.tally, tallyId(RAFT_DOC, day), 'x', pay.bondXp));
    return {
      counters,
      doc: {
        scope: member.id, key, day, sourceId: req.sourceId, moduleId: req.moduleId, shells: pay.shells, pearls: 0, bondXp: pay.bondXp,
        at: now(), by: member.id, device: deviceId(), ...(pay.resting ? { resting: true as const } : {}),
      },
    };
  });
}

function grantOneOff(req: GrantRequest, level?: number): RewardReceipt {
  const key = canonicalKey(req.key) as RewardKey;
  const def = oneOffDef(key)!;
  const member = me();
  const scope = def.to === 'member' ? (req.memberId ?? member.id) : RAFT_DOC;
  return record(req, grantId('ever', scope, key, req.sourceId), () => ({
    counters: [],
    doc: {
      scope, key, day: 'ever', sourceId: req.sourceId, moduleId: req.moduleId, ...computeOneOff(def, members().length),
      at: now(), by: member.id, device: deviceId(), ...(level ? { level } : {}),
    },
  }));
}

/** The payout for one Bond level (spec 4.7). Only the level watcher calls this. */
export function claimLevel(level: number): RewardReceipt {
  return grantOneOff({ key: LEVEL_KEY, moduleId: 'meta-economy', sourceId: `L${level}`, quiet: true }, level);
}
export const levelGrantId = (level: number): string => grantId('ever', RAFT_DOC, LEVEL_KEY, `L${level}`);

async function grant(req: GrantRequest): Promise<RewardReceipt> {
  const none = receipt({ grantId: '' });
  const def = typeof req?.key === 'string' ? oneOffDef(req.key) : undefined;
  if (!check(Boolean(def) || (typeof req?.key === 'string' && isRepeatable(req.key)), `unknown reward key "${String(req?.key)}"`)) return none;
  if (!check(Boolean(req.moduleId) && typeof req.sourceId === 'string' && req.sourceId !== '', `${req.key} needs a moduleId and a sourceId`)) return none;
  const other = req.memberId !== undefined && req.memberId !== me().id;
  if (!check(!other || req.key.startsWith('milestone.'), `${req.key} can only be granted to the member on this phone`)) return none;
  if (!check(!other || members().some((m) => m.id === req.memberId), 'that member is not on this Raft')) return none;
  if (!check(!def?.internal, `${req.key} is paid by the economy itself`)) return none;
  if (def?.onlyFor && def.onlyFor !== req.moduleId) {
    warnOnce(`${req.key} is only paid for ${def.onlyFor}; the request from ${req.moduleId} pays nothing`);
    return none;
  }
  if (!isReady()) await ready();
  return isRepeatable(req.key) ? grantRepeatable(req, req.key) : grantOneOff(req);
}

// ----- pairs ------------------------------------------------------------------------------------------------------

const halfField = (memberId: string): `h_${string}` => `h_${memberId}`;
export const halfOf = (doc: PairDoc | undefined, memberId: string | undefined): PairHalf | undefined =>
  memberId ? doc?.[halfField(memberId)] : undefined;

/** Both current members' halves are in. */
export function isComplete(doc: PairDoc | undefined): boolean {
  const all = members();
  return Boolean(doc) && all.length === 2 && all.every((m) => halfOf(doc, m.id));
}

/** The day label of the later half; for the same instant the lower member id counts as earlier. */
export function settlementDay(doc: PairDoc): string {
  const halves = members()
    .map((m) => ({ id: m.id, half: halfOf(doc, m.id) }))
    .filter((entry): entry is { id: string; half: PairHalf } => Boolean(entry.half))
    .sort((a, b) => a.half.at - b.half.at || (a.id < b.id ? -1 : 1));
  return halves[halves.length - 1]!.half.day;
}

export function pairReceipt(id: string, settled: PairSettlement, extra?: Partial<RewardReceipt>): RewardReceipt {
  return receipt({ grantId: id, pearls: settled.pearls, bondXp: settled.bondXp, resting: settled.resting, pair: 'complete', ...extra });
}

/** Move a settled pair's Pearls and Bond XP, then mark it. Safe to repeat from either phone. */
export async function paySettlement(id: string, doc: PairDoc, settled: PairSettlement): Promise<void> {
  paying.add(id);
  try {
    if (settled.pearls || settled.bondXp) {
      const noun = t(`noun.${doc.key}`);
      const reason = noun.charAt(0).toUpperCase() + noun.slice(1);
      const paid = await payOnce({ moduleId: doc.moduleId, reason, shells: 0, pearls: settled.pearls, bondXp: settled.bondXp }, id);
      if (paid.queued) return;
    }
    await write([op.merge(COLL.pairs, id, { settled: { applied: true } })]);
  } finally {
    paying.delete(id);
  }
}

export type Settled = { status: 'settled' | 'known'; receipt: RewardReceipt } | { status: 'open' | 'offline' };

let settling: Promise<unknown> = Promise.resolve();

const claiming = new Set<string>();
/** Is this phone asking for this pair's settlement? Until the answer is in, the document may show our own guess. */
export const isClaiming = (id: string): boolean => claiming.has(id);

const announced = new Set<string>();
/** Did this phone settle this pair itself, and say so there and then? */
export const isAnnounced = (id: string): boolean => announced.has(id);

/** Settle a pair if both halves are in. One at a time per phone, so each sees the counters the last one left. */
export function settlePair(id: string): Promise<Settled> {
  const task = settling.then(async () => {
    claiming.add(id);
    try {
      return await settleNow(id);
    } finally {
      claiming.delete(id);
      emit('answered', { id });
    }
  });
  settling = task.catch(() => undefined);
  return task;
}

async function settleNow(id: string): Promise<Settled> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const stored = await confirmed(COLL.pairs, id);
    if (stored === 'offline') return { status: 'offline' };
    const doc = stored?.data;
    if (!doc) return { status: 'open' };
    if (doc.settled) return { status: 'known', receipt: pairReceipt(id, doc.settled) };
    if (!isComplete(doc)) return { status: 'open' };

    const def = PAIRS[doc.key];
    const day = settlementDay(doc);
    const pay = computePair(def, raftTally(day));
    const settled: PairSettlement = { at: now(), day, ...pay, by: me().id, device: deviceId() };
    const result = await claim([
      op.merge(COLL.pairs, id, { settled }, { ifRev: stored.rev }),
      ...Object.entries(pairFields(def, pay)).map(([field, by]) => op.inc(COLL.tally, tallyId(RAFT_DOC, day), field, by)),
    ]);
    if (result === 'offline') return { status: 'offline' };
    if (result === 'ok') {
      const from = levelForXp(purse().xp);
      const to = levelForXp(purse().xp + pay.bondXp);
      const paid = pairReceipt(id, settled, to > from ? { levelUp: { from, to } } : undefined);
      paySettlement(id, doc, settled).catch(later('a Pearl did not reach the purse'));
      announced.add(id);
      emit('pair', { key: doc.key, pairId: doc.pairId, receipt: paid, live: true });
      return { status: 'settled', receipt: paid };
    }
    await wait(40 * (attempt + 1));
  }
  return { status: 'offline' };
}

const asking = new Set<string>();
/** Is a pairHalf() call on this phone still busy with this pair? Then that call brings the news, not the settler. */
export const isAsking = (id: string): boolean => asking.has(id);

const quietPairs = new Set<string>();
/** Did this phone ask for this pair quietly? Then nothing pops up for it later either. */
export const isQuietPair = (id: string): boolean => quietPairs.has(id);

async function pairHalf(req: PairHalfRequest): Promise<RewardReceipt> {
  const none = receipt({ grantId: '', pair: 'half' });
  if (!check(typeof req?.key === 'string' && isPairKey(req.key), `unknown pair key "${String(req?.key)}"`)) return none;
  if (!check(Boolean(req.moduleId) && Boolean(req.pairId), `${req.key} needs a moduleId and a pairId`)) return none;
  const mine = me().id;
  if (!isReady()) await ready();
  const id = pairDocId(req.key, req.pairId);
  const quiet = quietly(req.quiet);
  if (req.quiet) quietPairs.add(id);

  const known = get(COLL.pairs, id);
  if (halfOf(known, mine)) {
    if (known?.settled) return pairReceipt(id, known.settled, { duplicate: true, ...quiet });
    return receipt({ grantId: id, duplicate: true, pair: isComplete(known) ? 'complete' : 'half', ...quiet });
  }
  const half: PairHalf = { at: now(), day: today(), device: deviceId() };
  asking.add(id); // before the write: the settler hears of it at once
  try {
    return await joinPair(req, id, half);
  } finally {
    if (!carriedOn.has(id)) asking.delete(id);
  }
}

/** Pairs whose settlement outlived the call that asked for it. */
const carriedOn = new Set<string>();

async function joinPair(req: PairHalfRequest, id: string, half: PairHalf): Promise<RewardReceipt> {
  const mine = me().id;
  const quiet = quietly(req.quiet);
  await write([op.merge(COLL.pairs, id, { key: req.key, pairId: req.pairId, moduleId: req.moduleId, [halfField(mine)]: half })]);
  // First half, as far as this phone knows. If the other one is already out there, the settler finds them both.
  if (!halfOf(get(COLL.pairs, id), partner()?.id)) return receipt({ grantId: id, pair: 'half', ...quiet });

  const pending = receipt({ grantId: id, pair: 'complete', pending: true, ...quiet });
  if (!isOnline()) return pending;
  const task = settlePair(id);
  const first = await within(task, SETTLE_WAIT_MS);
  if (first === 'late') {
    carriedOn.add(id);
    const over = (): void => {
      carriedOn.delete(id);
      asking.delete(id);
    };
    task.finally(over).then(
      (done) => {
        if (done.status === 'settled' && !req.quiet) emit('late', [{ receipt: done.receipt, pair: req.key, backlog: false }]);
      },
      () => undefined,
    );
    return pending;
  }
  return 'receipt' in first ? { ...first.receipt, ...quiet } : pending;
}

// ----- reading ----------------------------------------------------------------------------------------------------

function preview(key: RewardKey | PairKey): Preview {
  const member = meOrNull();
  const day = today();
  const found = previewFor(key, member ? memberTally(member.id, day) : undefined, raftTally(day));
  check(found !== null, `unknown reward key "${String(key)}"`);
  return found ?? { shells: 0, pearls: 0, bondXp: 0, leftToday: 0 };
}

export const rewards: RewardsApi = {
  grant,
  pairHalf,
  preview,
  spend: spending.spend,
  undoSpend: spending.undoSpend,
  sealSpend: spending.sealSpend,
  giftShells: spending.giftShells,
  openGift: spending.openGift,
  lightLantern: spending.lightLantern,
  editLantern: spending.editLantern,
  on: (event, cb) => on(event, cb),
};

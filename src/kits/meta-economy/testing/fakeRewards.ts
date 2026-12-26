// An in-memory `rewards` for other kits' unit tests: real amounts and daily limits, no documents, no React.
//   const fake = createFakeRewards();
//   vi.mock('@/core/rewards', () => ({ rewards: fake.rewards }));
//   …; expect(fake.calls.grant).toContainEqual(expect.objectContaining({ key: 'care.goal' }));
import { PAIRS, REWARDS, SPEND } from '../config';
import { grantId, pairDocId } from '../ids';
import { canonicalKey, computeGrant, computeOneOff, computePair, isPairKey, isRepeatable, oneOffDef, pairFields, previewFor, tallyFields } from '../payout';
import type { GrantRequest, LedgerEntry, PairHalfRequest, RewardEvents, RewardReceipt, RewardsApi, SpendRequest } from '../types';

export interface FakeRewardsOptions {
  me?: string;
  partner?: string;
  day?: string;
  shells?: number;
  pearls?: number;
}

export function createFakeRewards(options: FakeRewardsOptions = {}) {
  const me = options.me ?? 'memberA';
  const partner = options.partner ?? 'memberB';
  let day = options.day ?? '2026-12-25';
  const wallet = { shells: options.shells ?? 0, pearls: options.pearls ?? 0, xp: 0 };
  let mine: Record<string, number> = {};
  let raft: Record<string, number> = {};
  const receipts = new Map<string, RewardReceipt>();
  const halves = new Map<string, Set<string>>();
  const ledger = new Map<string, LedgerEntry>();
  const calls = { grant: [] as GrantRequest[], pairHalf: [] as PairHalfRequest[], spend: [] as SpendRequest[] };
  const listeners = new Map<keyof RewardEvents, Set<(e: never) => void>>();
  const emit = <E extends keyof RewardEvents>(event: E, payload: RewardEvents[E]): void =>
    listeners.get(event)?.forEach((cb) => (cb as (e: RewardEvents[E]) => void)(payload));
  const add = (into: Record<string, number>, fields: Record<string, number>): void => {
    for (const [field, by] of Object.entries(fields)) into[field] = (into[field] ?? 0) + by;
  };
  const pay = (id: string, amounts: { shells?: number; pearls?: number; bondXp: number; resting?: boolean }, extra: Partial<RewardReceipt> = {}): RewardReceipt => {
    const receipt = { grantId: id, shells: 0, pearls: 0, duplicate: false, resting: false, ...amounts, ...extra };
    wallet.shells += receipt.shells;
    wallet.pearls += receipt.pearls;
    wallet.xp += receipt.bondXp;
    receipts.set(id, receipt);
    return receipt;
  };
  const complete = (req: Pick<PairHalfRequest, 'key' | 'pairId'>, id: string): RewardReceipt => {
    const payout = computePair(PAIRS[req.key], raft);
    add(raft, pairFields(PAIRS[req.key], payout));
    const receipt = pay(id, payout, { pair: 'complete' });
    emit('pair', { key: req.key, pairId: req.pairId, receipt, live: true });
    return receipt;
  };
  const buy = (what: Partial<LedgerEntry> & Pick<LedgerEntry, 'kind' | 'currency' | 'amount' | 'itemRef' | 'moduleId'>) => {
    if (wallet[what.currency] < what.amount) return { ok: false as const, reason: 'insufficient' as const };
    wallet[what.currency] -= what.amount;
    const at = Date.parse(`${day}T12:00:00Z`) + ledger.size;
    const entry: LedgerEntry = { id: `fake-${ledger.size + 1}`, at, by: me, device: 'fake', state: 'done', undoUntil: at + SPEND.undoMs, ...what };
    ledger.set(entry.id, entry);
    emit('spend', { entry });
    return { ok: true as const, ledgerId: entry.id, undoUntil: entry.undoUntil };
  };

  const rewards: RewardsApi = {
    async grant(req) {
      calls.grant.push(req);
      const quiet = req.quiet ? { quiet: true } : {};
      const one = oneOffDef(req.key);
      const id = grantId(one ? 'ever' : day, one && one.to !== 'member' ? 'raft' : (req.memberId ?? me), canonicalKey(req.key), req.sourceId);
      const known = receipts.get(id);
      if (known) return { ...known, duplicate: true, ...quiet };
      let receipt: RewardReceipt;
      if (one) receipt = pay(id, computeOneOff(one, 2), quiet);
      else if (isRepeatable(req.key)) {
        const payout = computeGrant(REWARDS[req.key], mine, raft);
        add(mine, tallyFields(REWARDS[req.key], payout));
        add(raft, payout.bondXp ? { x: payout.bondXp } : {});
        receipt = pay(id, payout, quiet);
      } else throw new Error(`unknown reward key "${req.key}"`);
      emit('grant', { req, receipt });
      return receipt;
    },
    async pairHalf(req) {
      calls.pairHalf.push(req);
      if (!isPairKey(req.key)) throw new Error(`unknown pair key "${String(req.key)}"`);
      const id = pairDocId(req.key, req.pairId);
      const known = receipts.get(id);
      if (known) return { ...known, duplicate: true };
      const set = halves.get(id) ?? new Set<string>();
      halves.set(id, set);
      const duplicate = set.has(me);
      set.add(me);
      if (set.size === 2) return complete(req, id);
      return { grantId: id, shells: 0, pearls: 0, bondXp: 0, duplicate, resting: false, pair: 'half' };
    },
    preview: (key) => previewFor(key, mine, raft) ?? { shells: 0, pearls: 0, bondXp: 0, leftToday: 0 },
    async spend(req) {
      calls.spend.push(req);
      const { currency, amount, itemRef, moduleId, giftTo, note, label } = req;
      return buy({ kind: giftTo ? 'gift' : 'spend', currency, amount, itemRef, moduleId, ...(giftTo ? { giftTo } : {}), ...(note ? { note } : {}), ...(label ? { label } : {}) });
    },
    async undoSpend(ledgerId) {
      const entry = ledger.get(ledgerId);
      if (!entry || entry.undoneAt || entry.sealed || entry.pouch === 'opened') return false;
      entry.undoneAt = entry.at + 1;
      wallet[entry.currency] += entry.amount;
      emit('undo', { entry });
      return true;
    },
    async sealSpend(ledgerId) {
      const entry = ledger.get(ledgerId);
      if (entry) entry.sealed = true;
    },
    async giftShells({ amount, note }) {
      return buy({ kind: 'pouch', currency: 'shells', amount, itemRef: 'meta-economy:pouch', moduleId: 'meta-economy', giftTo: partner, pouch: 'sent', ...(note ? { note } : {}) });
    },
    async openGift(ledgerId) {
      const entry = ledger.get(ledgerId);
      if (!entry || entry.kind !== 'pouch' || entry.undoneAt || entry.giftTo !== me) return { ok: false, amount: 0, reason: 'taken-back' };
      if (entry.pouch === 'opened') return { ok: false, amount: entry.amount, ...(entry.note ? { note: entry.note } : {}), reason: 'already-open' };
      entry.pouch = 'opened';
      wallet.shells += entry.amount;
      return { ok: true, amount: entry.amount, ...(entry.note ? { note: entry.note } : {}) };
    },
    async lightLantern({ line }) {
      const result = buy({ kind: 'lantern', currency: 'shells', amount: 500, itemRef: 'meta-economy:lantern', moduleId: 'meta-economy', ...(line ? { note: line } : {}) });
      return result.ok ? { ...result, lanternId: result.ledgerId } : result;
    },
    async editLantern(id) {
      return ledger.get(id)?.kind === 'lantern';
    },
    on(event, cb) {
      const set = listeners.get(event) ?? new Set();
      listeners.set(event, set);
      set.add(cb as (e: never) => void);
      return () => {
        set.delete(cb as (e: never) => void);
      };
    },
  };

  return {
    rewards, calls, wallet,
    /** The partner does their part of a pair. */
    partnerHalf(req: Pick<PairHalfRequest, 'key' | 'pairId'>): void {
      const id = pairDocId(req.key, req.pairId);
      const set = halves.get(id) ?? new Set<string>();
      halves.set(id, set);
      set.add(partner);
      if (set.size === 2 && !receipts.has(id)) complete(req, id);
    },
    /** A new day: limits start again. */
    nextDay(label: string): void {
      day = label;
      mine = {};
      raft = {};
    },
  };
}

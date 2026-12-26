// Buying: claim, spend, confirm (spec 4.5). Money and ownership are two systems, so the document is claimed
// first (held, invisible), then the wallet pays, then the hold comes off. boot.recover() finishes or undoes a
// purchase that was cut short. The wallet is paid under a key, so an unconfirmed payment can be given back.
import type { BatchOp, Json } from '@/core/sdk';
import { checkPurchase } from '../logic/buyRules';
import type { BuyPlan } from '../logic/buyRules';
import { COLL, PENDING_KEY } from '../logic/docs';
import type { OwnedDoc } from '../logic/docs';
import { firstUsableGrantId, purchaseDocId, wishDocId } from '../logic/ids';
import { toOwnedItem } from '../logic/visibility';
import { S } from '../strings';
import { itemName } from '../catalog';
import type { BuyFor, BuyResult, ItemId, MemberId, PurchaseOpts } from '../types';
import type { Boot } from './boot';
import { clearMarker, dropDocs, writeMarker } from './boot';
import type { Cache } from './cache';
import type { GoodsDeps } from './deps';
import { isConflict, isOffline } from './errors';
import { pause } from './retry';

/** How often, and how many times, to look whether another purchase of the same thing has finished. */
export const LOOK_MS = 250;
const LOOKS = 12;

/** An ask that was said yes to: skip the ask step, and buy for the one who asked. */
export interface Approval { beneficiary: MemberId }

export interface Purchases {
  purchase(itemId: ItemId, opts?: PurchaseOpts): Promise<BuyResult>;
  buyApproved(itemId: ItemId, opts: PurchaseOpts, approval: Approval): Promise<BuyResult>;
}

/** What buying needs from asking. */
export interface AskSide {
  create: CreateAsk;
  /** the thing is here now: asks for it are answered */
  close(itemId: ItemId, variant: string | undefined, target: BuyFor, ownedIds: string[]): Promise<void>;
}
export type CreateAsk = (itemId: ItemId, opts: PurchaseOpts, pearls: number) => Promise<BuyResult>;

export function makePurchases(d: GoodsDeps, cache: Cache, boot: () => Boot, asks: () => AskSide, busy: { count: number }): Purchases {
  let line: Promise<unknown> = Promise.resolve();
  /** One purchase at a time per phone, so the crash marker always describes the one in flight. */
  function inTurn<T>(job: () => Promise<T>): Promise<T> {
    const run = line.then(job, job);
    line = run.catch(() => undefined);
    return run;
  }

  /**
   * Somebody's document has the id this purchase wanted. 'again': it is settled now, so check afresh whether the thing
   * is owned or free; 'busy': another purchase of it is still under way.
   */
  async function whatIsThere(ids: readonly string[]): Promise<'again' | 'busy'> {
    if (ids.every((id) => !cache.ownedRow(id))) await d.db.refresh(COLL.owned);
    for (let look = 0; ; look++) {
      const rows = ids.flatMap((id) => cache.ownedRow(id) ?? []);
      if (rows.every((r) => !r.data.hold) || await boot().freeStale(ids)) return 'again';
      if (look >= LOOKS) return 'busy';
      await pause(LOOK_MS);
    }
  }

  async function carryOut(itemId: ItemId, plan: BuyPlan, opts: PurchaseOpts, me: MemberId): Promise<BuyResult | 'again'> {
    const at = d.now();
    const payKey = `pet-goods-kit:buy:${d.newId()}`;
    const ids = plan.docs.map((p) => {
      let id = purchaseDocId(d.newId());
      if (p.unique) {
        const slot = firstUsableGrantId(p.owner, itemId, opts.variant, (x) => cache.ownedRow(x)?.data.owner);
        // the usual id is held by a purchase in flight: claim it anyway and let the server say no
        if (!slot.taken || cache.ownedRow(slot.id)?.data.hold) id = slot.id;
      }
      return id;
    });
    const docs = plan.docs.map((p, i): OwnedDoc => {
      const doc: OwnedDoc = {
        itemId, owner: p.owner, acquiredAt: at, via: plan.price.pearls !== undefined ? 'pearl-shelf' : 'market',
        hold: { by: me, at }, paid: plan.price, payKey,
      };
      if (opts.variant) doc.variant = opts.variant;
      if (p.stash) doc.stash = true;
      if (ids.length === 2) doc.pair = ids[1 - i] as string;
      return doc;
    });

    const settleSoon = (): void => { boot().settle().catch((e: unknown) => d.report('unfinished purchase', e)); };
    const cancel = async (): Promise<void> => {
      await d.db.batch(dropDocs(ids));
      clearMarker(d);
    };
    writeMarker(d, { ids, phase: 'intent', at, by: me, payKey });
    try {
      await d.db.batch(docs.map((data, i): BatchOp => ({ op: 'set', coll: COLL.owned, id: ids[i] as string, data: data as unknown as Json, opts: { ifRev: 0 } })));
    } catch (error) {
      if (isOffline(error)) {
        // The claim may have arrived all the same. The marker stays, and settle() takes the claim away again.
        settleSoon();
        return { ok: false, reason: 'offline' };
      }
      clearMarker(d);
      if (!isConflict(error)) throw error;
      try {
        return await whatIsThere(ids) === 'again' ? 'again' : { ok: false, reason: 'offline' };
      } catch (why) {
        if (isOffline(why) || isConflict(why)) return { ok: false, reason: 'offline' };
        throw why;
      }
    }

    let paid: boolean;
    try {
      paid = await d.spend(plan.price, payKey);
    } catch (error) {
      if (isConflict(error)) {
        await cancel();
        return { ok: false, reason: 'offline' };
      }
      // No answer is not a no: the wallet may have paid. settle() asks for it back, now or when the signal returns.
      settleSoon();
      if (isOffline(error)) return { ok: false, reason: 'offline' };
      throw error;
    }
    if (!paid) {
      await cancel();
      return { ok: false, reason: 'funds' };
    }
    writeMarker(d, { ids, phase: 'spent', at, by: me, payKey });

    try {
      for (const id of ids) {
        if (await boot().finish(id, me) === 'home') continue;
        clearMarker(d); // undone on another device while this one was asleep, money and all
        return { ok: false, reason: 'offline' };
      }
      clearMarker(d);
    } catch (error) {
      // Paid, and noted down as paid: settle() lifts the hold when the signal is back.
      settleSoon();
      if (!isOffline(error) && !isConflict(error)) throw error;
    }

    if (plan.for !== 'gift' && d.db.get(COLL.wishes, wishDocId(me, itemId))) await d.db.del(COLL.wishes, wishDocId(me, itemId));
    if (plan.price.pearls !== undefined) {
      d.postActivity({
        feature: opts.feature ?? 'pet-cove', text: S.feedPearl(itemName(itemId, opts.variant)), icon: '🪢', together: true,
        key: `pet-goods-kit:own:${ids[0]}`, ...(opts.link ? { link: opts.link } : {}),
      }).catch((e: unknown) => d.report('feed line', e));
    }
    return { ok: true, owned: docs.map((data, i) => toOwnedItem({ id: ids[i] as string, data })) };
  }

  async function buy(itemId: ItemId, opts: PurchaseOpts, approval?: Approval, turn = 1): Promise<BuyResult> {
    await boot().ready();
    const me = d.me()?.id;
    if (!me) return { ok: false, reason: 'offline' };
    // purchases run one at a time, so a marker here was left by one that got no answer
    if (d.storage.get(PENDING_KEY) !== null && !await boot().settle()) return { ok: false, reason: 'offline' };
    const def = Object.prototype.hasOwnProperty.call(d.catalog, itemId) ? d.catalog[itemId] : undefined;
    const check = checkPurchase({
      def, me, partner: d.partner()?.id ?? null, visible: cache.shelf(me), online: d.online(),
      pearlMode: def?.price?.pearls !== undefined && !approval ? await d.pearlMode() : undefined,
      wallet: await d.wallet(),
      ...(opts.variant !== undefined ? { variant: opts.variant } : {}), ...(opts.for ? { for: opts.for } : {}),
      ...(opts.another ? { another: true } : {}),
      ...(approval ? { approved: true, beneficiary: approval.beneficiary } : {}),
    });
    if (!check.ok) {
      if (check.reason === 'needs-partner-ok') return asks().create(itemId, opts, def?.price?.pearls ?? 0);
      return { ok: false, reason: check.reason };
    }
    const result = await carryOut(itemId, check.plan, opts, me);
    if (result !== 'again') {
      if (result.ok && check.plan.price.pearls !== undefined && !approval) {
        asks().close(itemId, opts.variant, check.plan.for, result.owned.map((o) => o.id)).catch((e: unknown) => d.report('ask state', e));
      }
      return result;
    }
    return turn < 3 ? buy(itemId, opts, approval, turn + 1) : { ok: false, reason: 'owned' };
  }

  const guarded = (job: () => Promise<BuyResult>): Promise<BuyResult> => inTurn(async () => {
    busy.count += 1;
    try { return await job(); } finally { busy.count -= 1; }
  });
  return {
    async purchase(itemId, opts = {}) {
      await boot().ready();
      return guarded(() => buy(itemId, opts));
    },
    async buyApproved(itemId, opts, approval) {
      await boot().ready();
      return guarded(() => buy(itemId, opts, approval));
    },
  };
}

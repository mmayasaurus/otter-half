// Parcels (spec 4.7). A sender's phone learns nothing after sending, except a thank-you the receiver chose to send.
import type { BatchOp, Json } from '@/core/sdk';
import { DEFAULT_WRAP } from '../catalog';
import { COLL } from '../logic/docs';
import type { GiftDoc, OwnedDoc, PocketDoc } from '../logic/docs';
import {
  arrival, arrivalTrigger, checkGift, giftState, giftsLeft, giftsSentOn, nextRainyGift, rainyReleasedToday, toGift,
} from '../logic/giftState';
import { wishDocId } from '../logic/ids';
import { toOwnedItem } from '../logic/visibility';
import { S } from '../strings';
import type { Gift, GiftInput, GoodsCtx, OwnedItem, ThanksKind } from '../types';
import type { Boot } from './boot';
import type { Cache } from './cache';
import type { GoodsDeps } from './deps';
import { GoodsError } from './errors';
import type { Grants } from './grants';
import type { Held } from './held';

export const giftKey = (id: string): string => `pet-goods-kit:gift:${id}`;

export interface Gifts {
  sendGift(input: GiftInput, ctx?: GoodsCtx): Promise<Gift>;
  unstash(ownedId: string): Promise<void>;
  giftsLeftToday(): number;
  openGift(id: string): Promise<OwnedItem[]>;
  thankGift(id: string, kind: ThanksKind, ctx?: GoodsCtx): Promise<void>;
  releaseRainy(): Promise<Gift | null>;
  view(id: string): Gift | undefined;
}

export function makeGifts(d: GoodsDeps, cache: Cache, boot: () => Boot, held: Held, grants: Grants): Gifts {
  const need = (): string => {
    const me = d.me()?.id;
    if (!me) throw new GoodsError('unpaired', 'Nobody is signed in');
    return me;
  };
  const sentToday = (me: string): number => giftsSentOn(cache.gifts(), me, d.today(), d.dayKey);

  function view(id: string): Gift | undefined {
    const me = d.me()?.id;
    const row = cache.gifts().find((r) => r.id === id);
    return me && row ? toGift(row, me, cache.pockets().get(id), d.now()) : undefined;
  }

  return {
    view,
    async sendGift(input, ctx = {}) {
      await boot().ready();
      const me = need();
      // Something handed out here a moment ago has to exist before it can change hands.
      if (input.ownedIds.some((id) => held.get(id)) && !await grants.flush()) throw new GoodsError('not-yours');
      const why = checkGift(input, {
        me, partner: d.partner()?.id ?? null, now: d.now(), sentToday: sentToday(me), owned: cache.ownedRow, catalog: d.catalog,
      });
      if (why) throw new GoodsError(why);

      const giftId = d.newId();
      const at = d.now();
      const note = input.note?.trim();
      const ownedIds = [...new Set(input.ownedIds)];
      const gift: GiftDoc = { from: me, to: input.to, ownedIds, wrap: input.wrap ?? DEFAULT_WRAP, deliver: input.deliver, sentAt: at };
      if (note) gift.note = note;
      if (input.ref) gift.ref = input.ref.slice(0, 80);
      const ops: BatchOp[] = [{ op: 'set', coll: COLL.gifts, id: giftId, data: gift as unknown as Json }];
      for (const id of ownedIds) {
        const old = cache.ownedRow(id)?.data as OwnedDoc;
        ops.push({
          op: 'merge', coll: COLL.owned, id,
          patch: { owner: input.to, via: 'gift', origVia: old.via, giftedBy: me, note: note ?? null, wrappedIn: giftId, stash: null, acquiredAt: at, since: old.since ?? old.acquiredAt },
        });
        const wishId = wishDocId(input.to, old.itemId);
        const wish = cache.wishes().find((w) => w.id === wishId);
        if (wish && !wish.data.grantedBy) ops.push({ op: 'merge', coll: COLL.wishes, id: wishId, patch: { grantedBy: giftId, grantedAt: at } });
      }
      await d.db.batch(ops);
      // Timed and rainy-day parcels are found, never announced.
      if (input.deliver === 'now') {
        d.notifyPartner({
          feature: ctx.feature ?? 'pet-cove', kind: 'gift', title: S.notifyGift, key: giftKey(giftId), ...(ctx.link ? { link: ctx.link } : {}),
        }).catch((e: unknown) => d.report('gift notice', e));
      }
      return toGift({ id: giftId, data: gift }, me, undefined, at);
    },

    async unstash(ownedId) {
      await boot().ready();
      const row = cache.ownedRow(ownedId);
      if (!row || row.data.owner !== need()) throw new GoodsError('not-yours');
      if (row.data.stash) await d.db.merge(COLL.owned, ownedId, { stash: null });
    },

    giftsLeftToday() {
      const me = d.me()?.id;
      return me ? giftsLeft(sentToday(me)) : 0;
    },

    async openGift(id) {
      await boot().ready();
      const me = need();
      const row = cache.gifts().find((r) => r.id === id);
      const pocket = cache.pockets().get(id);
      const now = d.now();
      if (!row || row.data.to !== me || giftState(me, row.data, pocket, now) !== 'in-pocket') throw new GoodsError('not-in-pocket');
      const doc: PocketDoc = { arrivedAt: arrival(row.data, pocket, now) ?? now, openedAt: now, trigger: arrivalTrigger(row.data, pocket) };
      await d.db.set(COLL.pocket, id, doc as unknown as Json, { private: true });
      return row.data.ownedIds.flatMap((ownedId) => {
        const o = cache.ownedRow(ownedId);
        return o && o.data.wrappedIn === id ? [toOwnedItem(o)] : [];
      });
    },

    async thankGift(id, kind, ctx = {}) {
      await boot().ready();
      const me = need();
      const row = cache.gifts().find((r) => r.id === id);
      if (!row || row.data.to !== me || cache.pockets().get(id)?.openedAt === undefined) throw new GoodsError('not-in-pocket');
      if (row.data.thanks) return;
      await d.db.merge(COLL.gifts, id, { thanks: { kind, at: d.now() } });
      d.notifyPartner({
        feature: ctx.feature ?? 'pet-cove', kind: 'info', title: S.thanksNotify(d.me()?.name ?? S.partner, kind), body: S.thanksNotifyBody, key: `${giftKey(id)}:thanks`,
        ...(ctx.link ? { link: ctx.link } : {}),
      }).catch((e: unknown) => d.report('thank-you notice', e));
    },

    async releaseRainy() {
      await boot().ready();
      const me = need();
      const pockets = cache.pockets();
      if (rainyReleasedToday(pockets.values(), d.today(), d.dayKey)) return null;
      const row = nextRainyGift(cache.gifts(), pockets, me);
      // one that has waited its thirty days is in the pocket already and does not need a rough day
      if (!row || arrival(row.data, undefined, d.now()) !== null) return null;
      const doc: PocketDoc = { arrivedAt: d.now(), trigger: 'rainy' };
      await d.db.set(COLL.pocket, row.id, doc as unknown as Json, { private: true });
      return toGift(row, me, doc, d.now());
    },
  };
}

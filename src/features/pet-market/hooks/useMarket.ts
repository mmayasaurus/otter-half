// Everything a market screen needs to know, read live from the kits, the wallet and today's document.
import { useCallback, useMemo } from 'react';
import { db, now, useConnection, useDoc, useMe, usePartner, useSpace } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useToday, useWallet } from '@/core/services';
import { link } from '@/core/nav';
import { CATALOG, STAPLES, dailyStall, getItem, useGoodsReady, useInventory, useWishes } from '@/kits/pet-goods-kit';
import type { GoodsCtx, ItemId, StallSlot } from '@/kits/pet-goods-kit';
import { shownWishes } from '../logic/availability';
import { STAPLE_MAX } from '../logic/constants';
import { canAskFresh, stallPages, stallTables } from '../logic/stall';
import type { MarketCtx, MarketDay } from '../logic/types';

export const DAYS = 'pet-market.days';
export const MARKET_CTX: GoodsCtx = { feature: 'pet-market', link: link('pet-market', '/') };

const STAPLE_IDS: ItemId[] = STAPLES.filter((id) => getItem(id)?.price?.shells !== undefined).slice(0, STAPLE_MAX);

export interface Market {
  /** the inventory and the wishes have read the cache */
  ready: boolean;
  /** today's document has been read, so the number of tables is known */
  dayRead: boolean;
  me: Member;
  partner: Member | null;
  seed: string;
  tables: StallSlot[][];
  seen: ItemId[] | undefined;
  canAsk: boolean;
  asked: boolean;
  askFresh(): Promise<void>;
  ctx: MarketCtx;
}

export function useMarket(): Market {
  const me = useMe();
  const partner = usePartner();
  const seed = useSpace().id;
  const today = useToday();
  const { online } = useConnection();
  const { shells, pearls } = useWallet();
  const ready = useGoodsReady();
  const items = useInventory({ owner: 'any' });
  const { data: doc, loading } = useDoc<MarketDay>(DAYS, today);
  const mineRaw = useWishes(me.id);
  const theirsRaw = useWishes(partner?.id ?? '');
  const partnerId = partner?.id ?? null;

  const members = useMemo(() => (partnerId ? [me.id, partnerId] : [me.id]), [me.id, partnerId]);
  const pages = stallPages(doc, members);
  const tables = useMemo(
    () => stallTables((n) => dailyStall(today, seed, n ? { reshuffle: n } : {}), pages, CATALOG),
    [today, seed, pages],
  );
  const owns = useCallback<MarketCtx['owns']>((id, who, variant) => items.some((o) => o.itemId === id
    && (who === 'either' || o.owner === who)
    && (variant === undefined || (variant === null ? !o.variant : o.variant === variant))), [items]);

  const ctx = useMemo<MarketCtx>(() => ({
    today, tables, staples: STAPLE_IDS, me: me.id, partner: partnerId, online, wallet: { shells, pearls }, owns,
    myWishes: shownWishes(mineRaw, me.id, CATALOG, owns),
    partnerWishes: partnerId ? shownWishes(theirsRaw, partnerId, CATALOG, owns) : [],
  }), [today, tables, me.id, partnerId, online, shells, pearls, owns, mineRaw, theirsRaw]);

  const askFresh = useCallback(() => db.merge(DAYS, today, { day: today, fresh: { [me.id]: now() } }).then(() => undefined), [today, me.id]);
  return {
    ready, dayRead: !loading, me, partner, seed, tables, seen: doc?.seen,
    canAsk: canAskFresh(doc, me.id, members), asked: doc?.fresh?.[me.id] !== undefined, askFresh, ctx,
  };
}

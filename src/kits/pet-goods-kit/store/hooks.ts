// React over the store. Every hook is safe while signed out or loading: it returns the empty answer.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { now, useCollection, useSession } from '@/core/sdk';
import { day, useSpaceSetting, useToday } from '@/core/services';
import { useMyOtter } from '@/kits/pet-otter-kit';
import { CATALOG, SETS } from '../catalog';
import { askLists, isAnswered, nextAskChange } from '../logic/askRules';
import { COLL } from '../logic/docs';
import type { OwnedDoc, PocketDoc, Row } from '../logic/docs';
import {
  giftableReason, giftsLeft, giftsSentOn, isGiftDoc, nextArrivalAt, pocketOf, rainyReleasedToday, toGift,
} from '../logic/giftState';
import { makeRng } from '../logic/random';
import { computeStall, ownershipIndex, stallCutoff } from '../logic/stall';
import { hasCopy, inventory, isOwnedDoc, ownership, toOwnedItem, visibleRows } from '../logic/visibility';
import type { InventoryFilter } from '../logic/visibility';
import { isWishDoc, openWishes, shownWishes } from '../logic/wishRules';
import type { Ask, Gift, ItemId, LocalDay, MemberId, OwnedItem, OwnershipIndex, PearlMode, ServerTime, SetDef, StallSlot } from '../types';
import { isAskDoc, openedIds, pocketMap, rowsOf } from './cache';
import { PEARL_SETTING, asPearlMode, goods } from './live';

const byId = (rows: readonly Row<OwnedDoc>[]): Map<string, Row<OwnedDoc>> => new Map(rows.map((r) => [r.id, r]));

function useWarmStart(): void {
  const { me } = useSession();
  const id = me?.id;
  useEffect(() => {
    if (id) goods.boot.ready().catch((e: unknown) => goods.deps.report('start-up', e));
  }, [id]);
}

export function useGoodsReady(): boolean {
  useWarmStart();
  useSession();
  return useSyncExternalStore(goods.boot.subscribe, goods.boot.isReady, goods.boot.isReady);
}

const useHeld = (): ReturnType<typeof goods.held.list> => useSyncExternalStore(goods.held.subscribe, goods.held.list, goods.held.list);

function useOwnedRows(): Row<OwnedDoc>[] {
  useWarmStart();
  const { docs } = useCollection(COLL.owned);
  // a new list means something was handed out here, or has arrived
  const waiting = useHeld();
  return useMemo(() => (waiting.length ? goods.held.over(rowsOf(docs, isOwnedDoc)) : rowsOf(docs, isOwnedDoc)), [docs, waiting]);
}
function usePockets(): Map<string, PocketDoc> {
  const { docs } = useCollection(COLL.pocket);
  return useMemo(() => pocketMap(docs), [docs]);
}
function useOpened(): Set<string> {
  const pockets = usePockets();
  return useMemo(() => openedIds(pockets), [pockets]);
}

/** Re-renders at `at` (epoch ms), and when the page comes back into view. Returns the current time. */
function useClockAt(next: (t: number) => number | null, key: unknown): number {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const t = now();
    const at = next(t);
    const tick = (): void => setTime(now());
    const timer = at === null ? undefined : setTimeout(tick, Math.min(Math.max(0, at - t) + 40, 2_000_000_000));
    const seen = (): void => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', seen);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', seen);
    };
    // `next` closes over what `key` stands for; `time` re-arms the timer for the moment after this one
  }, [key, time]);
  return time;
}

export function useInventory(filter: InventoryFilter = {}): OwnedItem[] {
  const { me } = useSession();
  const rows = useOwnedRows();
  const opened = useOpened();
  const { kind, owner, set } = filter;
  return useMemo(() => (me ? inventory(rows, me.id, opened, CATALOG, {
    ...(kind ? { kind } : {}), ...(owner ? { owner } : {}), ...(set ? { set } : {}),
  }) : []), [rows, opened, me, kind, owner, set]);
}

export function useOwnership(itemId: ItemId, variant?: string): { mine: boolean; theirs: boolean; raft: boolean; copies: number } {
  const { me, partner } = useSession();
  const rows = useOwnedRows();
  const opened = useOpened();
  return useMemo(() => (me
    ? ownership(rows, me.id, partner?.id ?? null, opened, itemId, variant)
    : { mine: false, theirs: false, raft: false, copies: 0 }), [rows, opened, me, partner, itemId, variant]);
}

export function useSetProgress(setId?: string): { set: SetDef; owned: number; total: number }[] {
  const { me } = useSession();
  const rows = useOwnedRows();
  const opened = useOpened();
  return useMemo(() => {
    const shelf = me ? visibleRows(rows, me.id, opened).filter((r) => !r.data.stash) : [];
    return SETS.filter((s) => setId === undefined || s.id === setId)
      .map((set) => ({ set, owned: set.itemIds.filter((id) => hasCopy(shelf, id, 'either')).length, total: set.itemIds.length }));
  }, [rows, opened, me, setId]);
}

export function usePearlMode(): PearlMode {
  const [value] = useSpaceSetting<string>(PEARL_SETTING, 'open');
  const { partner } = useSession();
  return partner ? asPearlMode(value) : 'open';
}

export function useAsks(): { incoming: Ask[]; outgoing: Ask[] } {
  const { me } = useSession();
  useWarmStart();
  const { docs } = useCollection(COLL.asks);
  const owned = useOwnedRows();
  const opened = useOpened();
  const id = me?.id;
  const rows = useMemo(() => {
    const all = rowsOf(docs, isAskDoc);
    if (!id || !all.length) return all;
    const shelf = visibleRows(owned, id, opened);
    return all.filter((r) => !isAnswered(r.data, shelf, CATALOG));
  }, [docs, owned, opened, id]);
  const time = useClockAt((t) => nextAskChange(rows, t), rows);
  return useMemo(() => (me ? askLists(rows, me.id, Math.max(time, now())) : { incoming: [], outgoing: [] }), [rows, me, time]);
}

export interface Wrappable { item: OwnedItem; worn: boolean; stash: boolean }
/** Everything I could put in a parcel, worn things included. GiftSheet takes worn ones off first. */
export function useWrappable(): Wrappable[] {
  const { me } = useSession();
  const rows = useOwnedRows();
  const waiting = useHeld();
  const otter = useMyOtter();
  const worn = otter?.look.worn;
  return useMemo(() => {
    if (!me) return [];
    const on = new Set<string>(Object.values(worn ?? {}).filter((x): x is string => typeof x === 'string'));
    const seen = new Set<string>();
    return rows
      // what has not reached the server yet cannot change hands
      .filter((r) => giftableReason(r, me.id, CATALOG) === null && !waiting.some((g) => g.id === r.id))
      .sort((a, b) => Number(Boolean(b.data.stash)) - Number(Boolean(a.data.stash)) || b.data.acquiredAt - a.data.acquiredAt || (a.id < b.id ? -1 : 1))
      .map((r) => {
        const wearable = CATALOG[r.data.itemId]?.wearable?.wearableId;
        // of two copies only one is on the otter
        const isWorn = !r.data.stash && wearable !== undefined && on.has(wearable) && !seen.has(wearable);
        if (isWorn) seen.add(wearable);
        return { item: toOwnedItem(r), worn: isWorn, stash: Boolean(r.data.stash) };
      });
  }, [rows, waiting, me, worn]);
}
export function useGiftable(): OwnedItem[] {
  const all = useWrappable();
  return useMemo(() => all.filter((w) => !w.worn && !w.stash).map((w) => w.item), [all]);
}
export function useStash(): OwnedItem[] {
  const all = useWrappable();
  return useMemo(() => all.filter((w) => w.stash).map((w) => w.item), [all]);
}

function useGiftRows() {
  useWarmStart();
  const { docs } = useCollection(COLL.gifts);
  return useMemo(() => rowsOf(docs, isGiftDoc), [docs]);
}

export function useGiftsLeft(): number {
  const { me } = useSession();
  const rows = useGiftRows();
  const today = useToday();
  return useMemo(() => (me ? giftsLeft(giftsSentOn(rows, me.id, today, (ts) => day.key(ts))) : 0), [rows, me, today]);
}

export function usePocket(): Gift[] {
  const { me } = useSession();
  const rows = useGiftRows();
  const pockets = usePockets();
  const key = useMemo(() => ({ rows, pockets }), [rows, pockets]);
  const time = useClockAt((t) => (me ? nextArrivalAt(rows, pockets, me.id, t) : null), key);
  return useMemo(() => {
    if (!me) return [];
    const t = Math.max(time, now());
    return pocketOf(rows, pockets, me.id, t).map((r) => toGift(r, me.id, pockets.get(r.id), t));
  }, [rows, pockets, me, time]);
}

/** One gift by id, as this phone may see it. Internal to GiftReveal. */
export function useGift(id: string): { gift: Gift | null; trigger: PocketDoc['trigger'] | null; items: OwnedItem[] } {
  const { me } = useSession();
  const rows = useGiftRows();
  const pockets = usePockets();
  const owned = useOwnedRows();
  return useMemo(() => {
    const row = rows.find((r) => r.id === id);
    if (!row || !me) return { gift: null, trigger: null, items: [] };
    const index = byId(owned);
    const pocket = pockets.get(id);
    return {
      gift: toGift(row, me.id, pocket, now()),
      trigger: pocket?.trigger ?? (row.data.deliver === 'now' ? 'now' : 'time'),
      items: row.data.ownedIds.flatMap((x) => { const o = index.get(x); return o && o.data.wrappedIn === id ? [toOwnedItem(o)] : []; }),
    };
  }, [rows, pockets, owned, me, id]);
}

export function useRainyDayRelease(active: boolean): Gift | null {
  const { me } = useSession();
  const ready = useGoodsReady();
  const rows = useGiftRows();
  const pockets = usePockets();
  const today = useToday();
  const id = me?.id;
  useEffect(() => {
    if (!active || !ready || !id) return;
    goods.gifts.releaseRainy().catch((e: unknown) => goods.deps.report('rainy-day parcel', e));
  }, [active, ready, id, today, rows]);
  return useMemo(() => {
    if (!active || !me || !rainyReleasedToday(pockets.values(), today, (ts) => day.key(ts))) return null;
    const row = rows.find((r) => {
      const p = pockets.get(r.id);
      return p?.trigger === 'rainy' && p.openedAt === undefined && day.key(p.arrivedAt) === today;
    });
    return row ? toGift(row, me.id, pockets.get(row.id), now()) : null;
  }, [active, me, pockets, rows, today]);
}

export function useWishes(who: MemberId): ItemId[] {
  const { me } = useSession();
  useWarmStart();
  const { docs } = useCollection(COLL.wishes);
  const opened = useOpened();
  return useMemo(() => (me ? shownWishes(rowsOf(docs, isWishDoc), who, me.id, opened) : []), [docs, who, me, opened]);
}

/** What I could take off to make room. A wish that is granted already would not make any, and says nothing about it. */
export function useSwappableWishes(): ItemId[] {
  const { me } = useSession();
  const { docs } = useCollection(COLL.wishes);
  return useMemo(() => (me ? openWishes(rowsOf(docs, isWishDoc), me.id).map((w) => w.data.itemId) : []), [docs, me]);
}

export function dailyStall(dayKey: LocalDay, raftSeed: string, opts?: { reshuffle?: number; owned?: OwnershipIndex }): StallSlot[] {
  return computeStall(Object.values(CATALOG), dayKey, raftSeed, makeRng, opts);
}

export function useStallOwnership(cutoff?: ServerTime): OwnershipIndex {
  const { space } = useSession();
  const rows = useOwnedRows();
  const today = useToday();
  const at = cutoff ?? stallCutoff(today);
  const members = space?.members.length ?? 1;
  return useMemo(() => ownershipIndex(rows, CATALOG, members, at), [rows, members, at]);
}

export function useDailyStall(opts: { day?: LocalDay; reshuffle?: number; cutoff?: ServerTime } = {}): StallSlot[] {
  const { space } = useSession();
  const today = useToday();
  const dayKey = opts.day ?? today;
  const owned = useStallOwnership(opts.cutoff ?? stallCutoff(dayKey));
  const reshuffle = opts.reshuffle ?? 0;
  const seed = space?.id;
  return useMemo(() => (seed ? dailyStall(dayKey, seed, { reshuffle, owned }) : []), [seed, dayKey, reshuffle, owned]);
}

// Live views over the shared collections, and the few things every screen needs.
import { createContext, use, useCallback, useMemo, useState } from 'react';
import { randomSeed, rng } from '@/core/gamekit';
import { useCollection, useDoc, usePartner, usePresence, type Doc, type Member } from '@/core/sdk';
import { usePrivateDraft } from '@/kits/us-seal-kit';
import type { Json } from '@/core/sdk';
import type { TogetherProfile } from '@/kits/us-common-kit';
import { COLL } from './constants';
import { doneDreams, openDreams, type DoneRow, type DreamRow } from './logic/dreams';
import { liveGifts, type GiftRow } from './logic/gift';
import { wishesOf, type WishRow } from './logic/wishes';
import { parseDream, parseGift, parseWish, rowsOf, type LocalDay } from './types';

export interface Wishes {
  me: Member;
  partner: Member | null;
  /** my partner's name, or "your partner" until there is one */
  name: string;
  today: LocalDay;
  profile: TogetherProfile;
}
export const WishesContext = createContext<Wishes | null>(null);
export function useWishesApp(): Wishes {
  const value = use(WishesContext);
  if (!value) throw new Error('us-wishes: this screen needs its context');
  return value;
}

/** Work something out once per version of a collection, however many components ask. */
function once<Out>(make: (docs: Doc<unknown>[]) => Out): (docs: Doc<unknown>[]) => Out {
  const cache = new WeakMap<object, Out>();
  return (docs) => {
    let out = cache.get(docs);
    if (out === undefined) cache.set(docs, (out = make(docs)));
    return out;
  };
}
const dreamsOf = once((docs) => {
  const all: DreamRow[] = rowsOf(docs, parseDream);
  return { all, open: openDreams(all), done: doneDreams(all) };
});
const wishRowsOf = once((docs): WishRow[] => rowsOf(docs, parseWish));
const giftsOf = once((docs): GiftRow[] => liveGifts(rowsOf(docs, parseGift)));

export function useDreams(): { all: DreamRow[]; open: DreamRow[]; done: DoneRow[]; loading: boolean } {
  const { docs, loading } = useCollection<unknown>(COLL.dreams);
  return { ...dreamsOf(docs), loading };
}
export function useWishRows(): { rows: WishRow[]; loading: boolean } {
  const { docs, loading } = useCollection<unknown>(COLL.wishes);
  return { rows: wishRowsOf(docs), loading };
}
export function useWishlist(owner: string | undefined) {
  const { rows, loading } = useWishRows();
  return { ...useMemo(() => wishesOf(rows, owner), [rows, owner]), loading };
}
export function useGifts(): { gifts: GiftRow[]; loading: boolean } {
  const { docs, loading } = useCollection<unknown>(COLL.gifts);
  return { gifts: giftsOf(docs), loading };
}

/** One line of a list for this visit; it does not change while typing. */
export function usePick<T>(list: readonly T[]): T {
  return useState(() => rng(randomSeed()).pick(list))[0];
}

/** Online, and not asking for a quiet tide: someone who chose not to be seen simply dozes. */
export function usePartnerHere(): boolean {
  const partner = usePartner();
  const { online, at } = usePresence();
  const float = useDoc<{ veil?: boolean }>('meta-home.float', partner?.id ?? null);
  return online && at !== 'unseen' && float.data?.veil !== true && !(partner !== null && float.loading);
}

const KEY_MAX = 40;
export function draftKey(prefix: 'done' | 'stash' | 'give', id: string): string {
  const key = `${prefix}-${id}`;
  return key.length <= KEY_MAX ? key : `${prefix}-${id.slice(-30)}`;
}
/** A form that is never lost: what I typed, else what I typed before, else `base`. `clear` once it has been saved: the form then shows what was. */
export function useDrafted<T extends { [key: string]: Json }>(key: string, base: T): { value: T; set(patch: Partial<T>): void; clear(): void } {
  const { draft, save, clear: drop } = usePrivateDraft<T>(COLL.drafts, key);
  const [local, setLocal] = useState<T | null>(null);
  const value = local ?? (draft ? { ...base, ...draft } : base);
  const set = useCallback((patch: Partial<T>) => {
    const next = { ...value, ...patch };
    setLocal(next);
    save(next);
  }, [value, save]);
  const clear = useCallback(() => {
    drop();
    setLocal(null);
  }, [drop]);
  return { value, set, clear };
}

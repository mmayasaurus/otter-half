// What every screen reads: the two of you, the picks, the sets, the decks and what the picks remember.
import { createContext, use, useMemo } from 'react';
import { useCollection, useConnection, useDoc, useSpace } from '@/core/sdk';
import { day, useSpaceSetting } from '@/core/services';
import type { UsContext } from '@/kits/us-common-kit';
import { slipId } from './logic/credit';
import { historyOf, type History } from './logic/deal';
import type { DealWorld } from './logic/form';
import type { Names } from './logic/lines';
import {
  HIDDEN, PICKS, SETS, SLIPS, type Deck, type DeckCard, type HiddenDoc, type Pick, type PickDoc, type SavedSet, type SetDoc, type SlipDoc,
} from './types';

export interface PicksWorld extends UsContext { decks: readonly Deck[] | null; cards: ReadonlyMap<string, DeckCard>; decksFailed: boolean; reloadDecks(): void }
export const PicksContext = createContext<PicksWorld | null>(null);
export function useWorld(): PicksWorld {
  const w = use(PicksContext);
  if (!w) throw new Error('us-picks: screens live inside App');
  return w;
}

const EVERY: Pick[] = [];
export function usePicks(): { picks: Pick[]; loading: boolean } {
  const { docs, loading } = useCollection<PickDoc>(PICKS);
  const picks = useMemo(() => (docs.length ? docs.filter((d) => d.data?.order).map((d) => ({ ...d.data, id: d.id })) : EVERY), [docs]);
  return { picks, loading };
}
export function usePick(id: string): { pick: Pick | undefined; pending: boolean; loading: boolean } {
  const { doc, loading } = useDoc<PickDoc>(PICKS, id);
  const pick = useMemo(() => (doc?.data?.order ? { ...doc.data, id } : undefined), [doc, id]);
  return { pick, pending: doc?.pending ?? false, loading };
}
/** Sets that are not in the bin, the most recently used first. */
export function useSets(): { sets: SavedSet[]; loading: boolean } {
  const { docs, loading } = useCollection<SetDoc>(SETS);
  const sets = useMemo(() => docs
    .filter((d) => d.data?.options && !d.data.deletedAt)
    .map((d) => ({ ...d.data, id: d.id }))
    .sort((a, b) => (b.usedAt ?? b.createdAt) - (a.usedAt ?? a.createdAt)), [docs]);
  return { sets, loading };
}
export function useHidden(): { hidden: ReadonlySet<string>; loading: boolean } {
  const { docs, loading } = useCollection<HiddenDoc>(HIDDEN);
  return { hidden: useMemo(() => new Set(docs.map((d) => d.id)), [docs]), loading };
}
export function useSlip(pickId: string): { slip: SlipDoc | undefined; loading: boolean } {
  const { data, loading } = useDoc<SlipDoc>(SLIPS, slipId(pickId, useWorld().me.id));
  return { slip: data, loading };
}

const dayKey = (ts: number): string => day.key(ts);
export function useHistory(): History {
  const { picks } = usePicks();
  return useMemo(() => historyOf(picks, dayKey), [picks]);
}
export const useFavourites = () => useSpaceSetting('us-picks.favourites', true);

/** Everything dealing needs, or null while something is still loading. */
export function useDealer(): DealWorld | null {
  const { decks, today, profile } = useWorld();
  const { hidden, loading: a } = useHidden();
  const { loading: b } = usePicks();
  const history = useHistory();
  const [favourites] = useFavourites();
  const apart = profile.apartMode;
  return useMemo(
    () => (decks && !a && !b ? { decks, hidden, history, today, apart, favourites } : null),
    [decks, a, b, hidden, history, today, apart, favourites],
  );
}
export const useSpaceId = (): string => useSpace().id;

export function useNames(): Names {
  const { me, partner } = useWorld();
  return useMemo(() => ({ me: me.id, myName: me.name, partnerName: partner?.name ?? 'Your partner' }), [me.id, me.name, partner?.name]);
}
export const useOffline = (): boolean => !useConnection().online;

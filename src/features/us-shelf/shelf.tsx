// One place that knows the shelf: who we are, what is on it, tonight's round and every pair of verdicts.
import { createContext, useContext, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { now, setPresence, useCollection, useConnection, usePresence, type Doc } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { useUs } from '@/kits/us-common-kit';
import { liveDocs, purgeRemoved } from '@/kits/us-plan-kit';
import { useSealedPairs, type PairState } from '@/kits/us-seal-kit';
import { SETTING, background, closeNight, sweepNights, type Two } from './actions';
import { OFFLINE_LINE } from './copy';
import { effectiveState, readItem, type PairGlance } from './logic/items';
import { LIVE_MS, currentNight, readNight, superseded } from './logic/live';
import { readVerdict } from './logic/verdict';
import { ITEMS, NIGHTS, RATINGS } from './refs';
import type { Item, ItemDoc, ItemState, LocalDay, Night, NightDoc, Verdict, VerdictDraft } from './types';

export interface Shelf extends Two {
  today: LocalDay;
  loading: boolean;
  items: Item[];
  byId: ReadonlyMap<string, Item>;
  /** taken down, but still in the drawer */
  removed: ReadonlyMap<string, Item>;
  stateOf(item: Item): ItemState;
  nights: Night[];
  night: Night | null;
  pairs: ReadonlyMap<string, PairState<VerdictDraft>>;
}

const ShelfContext = createContext<Shelf | null>(null);
export function useShelf(): Shelf {
  const shelf = useContext(ShelfContext);
  if (!shelf) throw new Error('useShelf() needs <ShelfProvider>');
  return shelf;
}

const DRAWER_MS = 30 * 86_400_000;
let swept = false;

export function ShelfProvider({ children }: { children: ReactNode }): ReactElement {
  const { me, partner, today } = useUs();
  const { docs, loading } = useCollection<ItemDoc>(ITEMS);
  const { docs: nightDocs, loading: nightsLoading } = useCollection<NightDoc>(NIGHTS);
  const rated = useSealedPairs<VerdictDraft>(RATINGS, { lapseHours: 72 });
  const members = useMemo(() => (partner ? [me.id, partner.id] : [me.id]), [me.id, partner]);

  const nights = useMemo(() => nightDocs.flatMap((d) => readNight(d) ?? []), [nightDocs]);
  const night = currentNight(nights, now());
  useWake(night ? night.at + LIVE_MS : null);

  // Two rounds dealt out of range of each other: both phones close the larger ids.
  const extra = nightsLoading ? '' : superseded(nights, now()).join(' ');
  useEffect(() => {
    for (const id of extra.split(' ')) if (id) closeNight(id, 'superseded');
  }, [extra]);

  useEffect(() => {
    if (swept) return;
    swept = true;
    background('clearing the drawer', purgeRemoved(ITEMS));
    background('clearing old rounds', sweepNights({ me, partner, members }));
  }, [me, partner, members]);

  const shelf = useMemo<Shelf>(() => {
    const items = liveDocs(docs).flatMap((d) => readItem(d) ?? []);
    const gone = docs.filter((d): d is Doc<ItemDoc> => typeof d.data?.deletedAt === 'number' && now() - d.data.deletedAt < DRAWER_MS).flatMap((d) => readItem(d) ?? []);
    return {
      me, partner, members, today, loading, items,
      byId: new Map(items.map((i) => [i.id, i])),
      removed: new Map(gone.map((i) => [i.id, i])),
      stateOf: (i) => effectiveState(i, members),
      nights, night,
      pairs: new Map(rated.map((r) => [r.pairId, r.state])),
    };
  }, [me, partner, members, today, loading, docs, nights, night, rated]);
  return <ShelfContext.Provider value={shelf}>{children}</ShelfContext.Provider>;
}

/** Draws again once `at` has passed. */
function useWake(at: number | null): void {
  const [, wake] = useState(0);
  useEffect(() => {
    if (at === null) return;
    const timer = setTimeout(() => wake((n) => n + 1), Math.max(0, at - now()) + 50);
    return () => clearTimeout(timer);
  }, [at]);
}

/** What a pair of verdicts is good for right now. */
export function glanceOf(p: PairState<VerdictDraft> | undefined): PairGlance['ready'] {
  if (!p) return null;
  if (p.status === 'both' && p.theirs?.body !== undefined && !p.waiting) return 'open';
  const read = p.theirs?.body !== undefined && p.seenAt !== undefined;
  return !p.mine && p.theirs && !p.theirs.removed && !read ? 'add-mine' : null;
}

/** Both verdicts, once both may be read and have been opened. */
export function openedPair(p: PairState<VerdictDraft> | undefined): { mine: Verdict; theirs: Verdict } | null {
  const [mine, theirs] = [readVerdict(p?.mine?.body), readVerdict(p?.theirs?.body)];
  return p?.status === 'revealed' && mine && theirs ? { mine, theirs } : null;
}

/** Tells the other phone that Tonight? is open here, and says whether it is open there. */
export function useOnTonight(nightId: string | null, publish: boolean): boolean {
  const presence = usePresence();
  useEffect(() => {
    if (!publish || !nightId) return;
    const tell = (): void => setPresence({ 'us-shelf.tonight': document.visibilityState === 'visible' ? nightId : null });
    tell();
    document.addEventListener('visibilitychange', tell);
    return () => {
      document.removeEventListener('visibilitychange', tell);
      setPresence({ 'us-shelf.tonight': null });
    };
  }, [publish, nightId]);
  return nightId !== null && presence.online && presence.state['us-shelf.tonight'] === nightId;
}

export const useHushed = (): [Record<string, LocalDay>, (v: Record<string, LocalDay>) => Promise<void>] => useMySetting<Record<string, LocalDay>>(SETTING.hushed, {});

/** One quiet line per screen while out of range. */
export function OfflineLine(): ReactElement | null {
  const { online } = useConnection();
  return online ? null : <p role="status" className="px-1 text-center text-sm font-semibold text-ink-2">{OFFLINE_LINE}</p>;
}

const MONTHS = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' });
const at = (d: LocalDay): Date => new Date(`${d}T00:00:00Z`);
/** "March", with the year when it is not this one. */
export const monthName = (d: LocalDay, today: LocalDay = day.today()): string => (d.slice(0, 4) === today.slice(0, 4) ? MONTHS.format(at(d)) : `${MONTHS.format(at(d))} ${d.slice(0, 4)}`);
export const monthHeading = (d: LocalDay): string => `${MONTHS.format(at(d))} ${d.slice(0, 4)}`;

// What this member has already been shown. A private document: the partner's phone never receives it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, ConflictError, OfflineError, db, useConnection, useDoc, useMe } from '@/core/sdk';
import type { Id } from '@/kits/rpg-engine';
import type { StationId, TimerDoc } from '@/kits/rpg-save';
import { DAY_MS } from './model';
import type { Lodger } from './model';

export const SEEN = 'rpg-lodge.seen';
const SEEN_V = 1;
const KEEP_MS = 14 * DAY_MS;
const DOCKETS_MAX = 60;

export interface LodgeSeen {
  v: number;
  /** The highest level whose ceremony I have watched. */
  levels: Partial<Record<StationId, number>>;
  /** Timer id -> when I read its docket. */
  dockets: Record<string, number>;
  /** Chapter ids whose lodger has been introduced to me. */
  lodgers: Record<Id, 1>;
  /** The first-errand hint has been shown. */
  sentOne?: true;
}
export interface LodgeNow {
  levels: Partial<Record<StationId, number>>;
  timers: readonly TimerDoc[];
  lodgers: readonly Pick<Lodger, 'chapterId'>[];
}

/** A first visit starts from what is there: nothing old is celebrated. An errand nobody has opened stays on the door. */
export const firstSeen = (n: LodgeNow, at: number): LodgeSeen => ({
  v: SEEN_V,
  levels: { ...n.levels },
  dockets: Object.fromEntries(n.timers.filter((t) => t.status === 'claimed').map((t) => [t.id, at])),
  lodgers: Object.fromEntries(n.lodgers.map((l) => [l.chapterId, 1 as const])),
});

export interface LevelNews { stationId: StationId; from: number; to: number }
/** Stations that went up since I last looked. */
export const levelNews = (seen: LodgeSeen | undefined, levels: LodgeNow['levels']): LevelNews[] =>
  (seen?.v === SEEN_V ? (Object.entries(levels) as [StationId, number][]) : [])
    .map(([stationId, to]) => ({ stationId, from: seen?.levels[stationId] ?? 1, to })).filter((n) => n.to > n.from);
export const lodgerNews = <T extends Pick<Lodger, 'chapterId'>>(seen: LodgeSeen | undefined, lodgers: readonly T[]): T[] =>
  (seen?.v === SEEN_V ? lodgers.filter((l) => !(l.chapterId in seen.lodgers)) : []);

/** The document without old docket entries, or null while there is no need. */
export function tidySeen(seen: LodgeSeen, at: number): LodgeSeen | null {
  const rows = Object.entries(seen.dockets);
  if (seen.v !== SEEN_V || rows.length <= DOCKETS_MAX) return null;
  const fresh = rows.filter(([, when]) => at - when < KEEP_MS);
  return fresh.length < rows.length ? { ...seen, dockets: Object.fromEntries(fresh) } : null;
}

type SeenPatch = { levels?: LodgeSeen['levels']; dockets?: LodgeSeen['dockets']; lodgers?: LodgeSeen['lodgers']; sentOne?: true };
export const withPatch = (s: LodgeSeen, p: SeenPatch): LodgeSeen => ({
  ...s, ...p, levels: { ...s.levels, ...p.levels }, dockets: { ...s.dockets, ...p.dockets }, lodgers: { ...s.lodgers, ...p.lodgers },
});
export interface SeenApi { seen: LodgeSeen | undefined; mark(p: SeenPatch): void }

/** `current` is null until the lodge knows its own state. */
export function useSeen(current: LodgeNow | null, at: number): SeenApi {
  const me = useMe();
  const { online } = useConnection();
  const { data, loading } = useDoc<LodgeSeen>(SEEN, me.id);
  // until the document is there, the first look is the present state: an errand that waits is on the door at once
  const [first, setFirst] = useState<LodgeSeen>();
  if (!first && !data && !loading && current) setFirst(firstSeen(current, at));
  const latest = useRef(first);
  latest.current = first;
  const needed = !loading && !data && current !== null && online;
  useEffect(() => {
    if (!needed || !current) return;
    let live = true;
    // `ifRev: 0` leaves a document alone that this phone has only not received so far
    void db.load(SEEN).then(async () => {
      if (live && !db.get(SEEN, me.id)) await db.set(SEEN, me.id, latest.current ?? firstSeen(current, at), { private: true, ifRev: 0 });
    }).catch((err: unknown) => {
      // another of my phones was first, or the signal went: the next visit finds out
      if (!(err instanceof ConflictError || err instanceof OfflineError || err instanceof ApiError)) throw err;
    });
    return () => { live = false; };
    // the state at the moment it is needed is the right one; later changes are news
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needed, me.id]);

  const tidy = data ? tidySeen(data, at) : null;
  useEffect(() => { if (tidy) void db.set(SEEN, me.id, tidy); });

  const writable = data?.v === SEEN_V;
  const absent = !data;
  const mark = useCallback((p: SeenPatch) => {
    if (writable) void db.merge<LodgeSeen>(SEEN, me.id, p);
    // not written yet: it goes into the document as it will be created
    else if (absent) setFirst((f) => f && withPatch(f, p));
  }, [writable, absent, me.id]);
  return useMemo(() => ({ seen: data ?? first, mark }), [data, first, mark]);
}

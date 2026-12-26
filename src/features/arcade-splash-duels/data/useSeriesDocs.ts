// The two half documents of a live series (each member writes only their own) and who sits what out.
import { useCallback, useMemo } from 'react';
import { db, now, useCollection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { MAX_SIT_OUT, asPrefs, seriesPool } from '../logic/lineup';
import type { Prefs } from '../logic/lineup';
import { mergeSeries, oldHalves } from '../logic/series';
import type { HalfRound, SeriesHalfDoc, SeriesView } from '../logic/series';
import { SPLASH_IDS } from '../logic/splashes';
import { RULES_VERSION } from '../logic/types';
import type { SplashId } from '../logic/types';
import { PREFS, SERIES } from './collections';

const halfId = (sid: string, memberId: string): string => `${sid}.${memberId}`;

export function useSeriesDocs(): { views: SeriesView[]; mine: SeriesHalfDoc[]; theirs: SeriesHalfDoc[]; loading: boolean } {
  const me = useMe();
  const partner = usePartner();
  const { docs, loading } = useCollection<SeriesHalfDoc>(SERIES);
  return useMemo(() => {
    const of = (id: string | undefined) => (id ? docs.filter((d) => d.id === halfId(d.data.sid, id)).map((d) => d.data) : []);
    const mine = of(me.id);
    const theirs = of(partner?.id);
    return { views: mergeSeries(mine, theirs, now()), mine, theirs, loading };
  }, [docs, loading, me.id, partner?.id]);
}

/** My half: opened once per series, a round at a time, closed at the end. All plain writes, safe offline. */
export const myHalf = {
  open(meId: string, sid: string, order: SplashId[], comfort: ComfortLevel): void {
    if (db.get(SERIES, halfId(sid, meId))) return;
    const at = now();
    void db.set<SeriesHalfDoc>(SERIES, halfId(sid, meId), { v: 1, rulesVersion: RULES_VERSION, sid, startedAt: at, updatedAt: at, order, comfort, rounds: {} });
  },
  round(meId: string, sid: string, index: number, round: HalfRound, comfort: ComfortLevel): void {
    void db.merge<SeriesHalfDoc>(SERIES, halfId(sid, meId), { rounds: { [index]: round }, comfort, updatedAt: now() });
  },
  close(meId: string, sid: string): void {
    if (db.get<SeriesHalfDoc>(SERIES, halfId(sid, meId))?.data.closed) return;
    void db.merge<SeriesHalfDoc>(SERIES, halfId(sid, meId), { closed: 'finished', updatedAt: now() });
  },
  tidy(meId: string, mine: readonly SeriesHalfDoc[]): void {
    for (const half of oldHalves(mine)) void db.del(SERIES, halfId(half.sid, meId));
  },
};

interface PrefsDoc { v: 1; sitOut: SplashId[]; splashes: SplashId[] }

export function usePrefs(): { mine: Prefs; theirs: Prefs; pool: SplashId[]; loading: boolean; toggle: (id: SplashId) => void; publish: () => void } {
  const me = useMe();
  const partner = usePartner();
  const own = useDoc<PrefsDoc>(PREFS, me.id);
  const other = useDoc<PrefsDoc>(PREFS, partner?.id);
  const mine = useMemo(() => asPrefs(own.data), [own.data]);
  const theirs = useMemo(() => asPrefs(other.data), [other.data]);
  const pool = useMemo(() => seriesPool(mine, theirs), [mine, theirs]);
  const save = useCallback((sitOut: SplashId[]) => void db.set<PrefsDoc>(PREFS, me.id, { v: 1, sitOut, splashes: [...SPLASH_IDS] }), [me.id]);
  const toggle = useCallback((id: SplashId) => {
    if (mine.sitOut.includes(id)) save(mine.sitOut.filter((s) => s !== id));
    else if (mine.sitOut.length < MAX_SIT_OUT) save([...mine.sitOut, id]);
  }, [mine, save]);
  /** Tells the other phone which splashes this build has. */
  const publish = useCallback(() => {
    if (own.loading || own.data?.splashes?.join() === SPLASH_IDS.join()) return;
    save([...mine.sitOut]);
  }, [own.loading, own.data, mine, save]);
  return { mine, theirs, pool, loading: own.loading || other.loading, toggle, publish };
}

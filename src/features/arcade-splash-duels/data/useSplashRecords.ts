// Best points per splash and member, from gauntlets, practice and live series.
import { useCallback, useMemo } from 'react';
import { db, now, useCollection, useMe, usePartner } from '@/core/sdk';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { improve, openBest, reseal } from '../logic/records';
import type { SplashBest, SplashRecordDoc } from '../logic/records';
import { SPLASH_IDS } from '../logic/splashes';
import type { SplashId, SplashScore } from '../logic/types';
import { RECORDS } from './collections';

const recordId = (memberId: string, splash: SplashId): string => `${memberId}.${splash}`;
export type BestTable = Partial<Record<SplashId, SplashBest>>;

export function useSplashRecords(): {
  mine: BestTable; theirs: BestTable;
  /** Keeps a best. Returns true when it is a new one. `sealUntil`: my partner sees the old best until then. */
  record: (splash: SplashId, score: SplashScore, comfort: ComfortLevel, sealUntil?: number) => boolean;
  /** Opens the bests of a run to my partner, or keeps them sealed until later. */
  settle: (splashes: readonly SplashId[], until: number | undefined) => void;
} {
  const me = useMe();
  const partner = usePartner();
  const { docs } = useCollection<SplashRecordDoc>(RECORDS);
  const tables = useMemo(() => {
    const byId = new Map(docs.map((d) => [d.id, d.data]));
    const table = (id: string | undefined, read: (doc: SplashRecordDoc | undefined) => SplashBest | undefined): BestTable =>
      (id ? Object.fromEntries(SPLASH_IDS.flatMap((s) => {
        const best = read(byId.get(recordId(id, s)));
        return best ? [[s, best]] : [];
      })) : {});
    const at = now();
    return { mine: table(me.id, (d) => d), theirs: table(partner?.id, (d) => openBest(d, at)) };
  }, [docs, me.id, partner?.id]);

  const record = useCallback((splash: SplashId, score: SplashScore, comfort: ComfortLevel, sealUntil?: number): boolean => {
    const at = now();
    const next = improve(db.get<SplashRecordDoc>(RECORDS, recordId(me.id, splash))?.data, { points: score.points, raw: score.raw, comfort, at }, sealUntil, at);
    if (!next) return false;
    void db.set<SplashRecordDoc>(RECORDS, recordId(me.id, splash), next);
    return true;
  }, [me.id]);
  const settle = useCallback((splashes: readonly SplashId[], until: number | undefined) => {
    for (const splash of splashes) {
      const doc = db.get<SplashRecordDoc>(RECORDS, recordId(me.id, splash))?.data;
      if (doc?.sealed && doc.sealed.until !== until) void db.set<SplashRecordDoc>(RECORDS, recordId(me.id, splash), reseal(doc, until));
    }
  }, [me.id]);
  return { ...tables, record, settle };
}

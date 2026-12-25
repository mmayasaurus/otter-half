// Plans: listing, saving and putting one up in a single all-or-nothing write (spec 3.6, 4.14).
import { useCallback, useMemo } from 'react';
import { ConflictError, OfflineError, db, newId, now, useCollection, type BatchOp, type Json } from '@/core/sdk';
import { autoPlanId, cleanPlanName, planApply, snapshot, type PlanResult } from '../logic/plans';
import type { Placement, PlanDoc } from '../types';
import { PLACEMENTS, useDen } from './den';

export const LAYOUTS = 'pet-holt.layouts';
export type PlanRow = PlanDoc & { id: string };
export type PutUp = 'up' | 'same' | 'shifted' | 'offline';

/** Interfaces have no index signature, so a batch needs telling that a document is plain JSON. */
const json = (doc: PlanDoc | Placement) => doc as unknown as Json;
const isPlan = (d: unknown): d is PlanDoc => typeof d === 'object' && d !== null && Array.isArray((d as PlanDoc).pieces) && typeof (d as PlanDoc).name === 'string';

export interface Plans {
  loading: boolean;
  named: PlanRow[];
  auto: PlanRow | null;
  preview(plan: PlanDoc): PlanResult;
  save(name: string, over?: string): Promise<void>;
  copy(plan: PlanDoc): Promise<void>;
  rename(id: string, name: string): Promise<void>;
  remove(id: string): Promise<void>;
  putUp(plan: PlanDoc): Promise<PutUp>;
}

export function usePlans(room: 'nook' | 'commons'): Plans {
  const den = useDen();
  const { docs, loading } = useCollection<PlanDoc>(LAYOUTS);
  const { peek, noteLayout, myNook } = den;
  const me = den.me.id;
  const key = room === 'commons' ? 'commons' : myNook;

  const rows = useMemo(() => docs.filter((d) => isPlan(d.data) && d.data.room === room && (room === 'commons' || d.data.nookOf === me))
    .map((d): PlanRow => ({ ...d.data, id: d.id })), [docs, room, me]);
  const autoId = autoPlanId(room, me);
  const named = useMemo(() => rows.filter((r) => !r.auto).sort((a, b) => b.savedAt - a.savedAt), [rows]);
  const auto = rows.find((r) => r.id === autoId) ?? null;

  const save = useCallback(async (name: string, over?: string) => {
    const plan: PlanDoc = {
      room, ...(room === 'nook' ? { nookOf: me } : {}), name: cleanPlanName(name), savedBy: me, savedAt: now(), pieces: snapshot(peek(), key),
    };
    await db.set(LAYOUTS, over ?? newId(), plan);
  }, [room, me, key, peek]);

  const putUp = useCallback(async (plan: PlanDoc): Promise<PutUp> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = planApply(plan, peek(), me, now(), newId());
      if (!result.auto) return 'same';
      const ops: BatchOp[] = [
        { op: 'set', coll: LAYOUTS, id: autoId, data: json(result.auto) },
        ...result.writes.map((w): BatchOp => ({ op: 'set', coll: PLACEMENTS, id: w.id, data: json(w.next), opts: { ifRev: w.ifRev } })),
      ];
      try {
        await db.batch(ops);
        noteLayout(result.writes);
        return 'up';
      } catch (error) {
        if (error instanceof OfflineError) return 'offline';
        if (!(error instanceof ConflictError)) throw error;
        await new Promise((resolve) => setTimeout(resolve, 200)); // the refused write brought the current den along
      }
    }
    return 'shifted';
  }, [me, autoId, peek, noteLayout]);

  return {
    loading, named, auto, save, putUp,
    preview: (plan) => planApply(plan, den.state, me, now(), 'preview'),
    async copy(plan) {
      const { room: which, pieces, name } = plan;
      await db.set(LAYOUTS, newId(), { room: which, name, pieces, savedBy: me, savedAt: now(), ...(which === 'nook' ? { nookOf: me } : {}) } satisfies PlanDoc);
    },
    async rename(id, name) { await db.merge(LAYOUTS, id, { name: cleanPlanName(name) }); },
    async remove(id) { await db.del(LAYOUTS, id); },
  };
}

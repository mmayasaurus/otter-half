// Live views of sets and runs.
import { useMemo } from 'react';
import { now, useCollection, useMe, usePartner } from '@/core/sdk';
import { COLL } from '../config';
import type { RunDoc, SetDoc } from '../logic/types';
import { boardNumbers, boardRowState, roundIdOf, runIdOf, type BoardRow, type Row } from '../logic/views';

export function useRuns(): { runs: ReadonlyMap<string, RunDoc>; loading: boolean } {
  const { docs, loading } = useCollection<RunDoc>(COLL.runs);
  return useMemo(() => ({ runs: new Map(docs.filter((d) => d.data).map((d) => [d.id, d.data])), loading }), [docs, loading]);
}

export function useSets(): { sets: Row<SetDoc>[]; loading: boolean } {
  const { docs, loading } = useCollection<SetDoc>(COLL.sets);
  return useMemo(() => ({ sets: docs.filter((d) => d.data).map((d) => ({ id: d.id, data: d.data })), loading }), [docs, loading]);
}

export interface SetView {
  set: SetDoc | undefined;
  rows: BoardRow[];
  runOf(n: number): RunDoc | undefined;
  loading: boolean;
}

export function useSetView(setId: string): SetView {
  const me = useMe();
  const partner = usePartner();
  const { sets, loading } = useSets();
  const { runs, loading: runsLoading } = useRuns();
  const set = useMemo(() => sets.find((s) => s.id === setId)?.data, [sets, setId]);
  return useMemo(() => {
    const runOf = (n: number): RunDoc | undefined => runs.get(runIdOf(roundIdOf(setId, n), me.id));
    const at = now();
    const rows = set ? boardNumbers(set).map((n) => boardRowState(set, n, { me: me.id, partner: partner?.id ?? null, run: runOf(n), at })) : [];
    return { set, rows, runOf, loading: loading || runsLoading };
  }, [set, runs, setId, me.id, partner?.id, loading, runsLoading]);
}

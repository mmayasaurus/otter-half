// Live views of the documents.
import { useMemo } from 'react';
import { useCollection, useMe, usePartner } from '@/core/sdk';
import { COLL } from '../config';
import type { RecordsDoc, RoundDoc, Row, RunDoc, SoloRunDoc } from '../logic/types';
import { roundRowState, runIdOf, type RowState } from '../logic/views';

function useRows<T>(coll: string): { rows: Row<T>[]; loading: boolean } {
  const { docs, loading } = useCollection<T>(coll);
  return useMemo(() => ({ rows: docs.filter((d) => d.data).map((d) => ({ id: d.id, data: d.data })), loading }), [docs, loading]);
}

export const useRounds = (): { rows: Row<RoundDoc>[]; loading: boolean } => useRows<RoundDoc>(COLL.rounds);
export const useSoloRuns = (): { rows: Row<SoloRunDoc>[]; loading: boolean } => useRows<SoloRunDoc>(COLL.solo);

export function useRuns(): { runs: ReadonlyMap<string, RunDoc>; loading: boolean } {
  const { rows, loading } = useRows<RunDoc>(COLL.runs);
  return useMemo(() => ({ runs: new Map(rows.map((r) => [r.id, r.data])), loading }), [rows, loading]);
}

export function useRecords(memberId: string | undefined): RecordsDoc | undefined {
  const { rows } = useRows<RecordsDoc>(COLL.records);
  return rows.find((r) => r.id === memberId)?.data;
}

export interface RoundView {
  round: RoundDoc | undefined;
  run: RunDoc | undefined;
  state: RowState | null;
  loading: boolean;
}

export function useRoundView(roundId: string): RoundView {
  const me = useMe();
  const partner = usePartner();
  const { rows, loading } = useRounds();
  const { runs, loading: runsLoading } = useRuns();
  const round = useMemo(() => rows.find((r) => r.id === roundId)?.data, [rows, roundId]);
  const run = runs.get(runIdOf(roundId, me.id));
  const state = round ? roundRowState(round, { me: me.id, partner: partner?.id ?? null, run }) : null;
  return { round, run, state, loading: loading || runsLoading };
}

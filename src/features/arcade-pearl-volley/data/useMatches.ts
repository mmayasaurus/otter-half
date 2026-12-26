import { useMemo } from 'react';
import { useCollection } from '@/core/sdk';
import { MATCHES, isMatchDoc, type MatchDoc } from './matches';

export interface MatchRow extends MatchDoc { id: string }

/** Newest first. */
export function useMatches(limit: number): { rows: MatchRow[]; loading: boolean } {
  const { docs, loading } = useCollection<MatchDoc>(MATCHES);
  const rows = useMemo(() => docs
    .flatMap((d) => (isMatchDoc(d.data) ? [{ ...d.data, id: d.id }] : []))
    .sort((a, b) => b.at - a.at)
    .slice(0, limit), [docs, limit]);
  return { rows, loading: loading && docs.length === 0 };
}

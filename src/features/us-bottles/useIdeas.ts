// The couple's own open-when ideas, live.
import { useMemo } from 'react';
import { useCollection } from '@/core/sdk';
import { sortIdeas, type CoupleIdeas } from './logic';
import { LABELS, type LabelIdea } from './model';

export function useIdeas(me: string): { couple: CoupleIdeas; loading: boolean } {
  const { docs, loading } = useCollection<LabelIdea>(LABELS);
  return useMemo(() => ({ couple: sortIdeas(docs.filter((d) => d.data?.v === 1).map((d) => ({ ...d.data, id: d.id })), me), loading }), [docs, loading, me]);
}

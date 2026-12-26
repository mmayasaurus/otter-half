// Barnacle's Catch, stored as it is played, so a closed run goes on where it stopped (spec 3.8).
import { useMemo } from 'react';
import { useCollection, useMe } from '@/core/sdk';
import { SOLO } from '../config';
import type { SoloRun } from '../logic/types';

/** My newest unfinished catch, if any. */
export function useOpenCatch(): string | undefined {
  const me = useMe();
  const { docs } = useCollection<SoloRun>(SOLO);
  return useMemo(() => docs.filter((d) => d.data?.by === me.id && !d.data.done).sort((a, b) => b.data.startedAt - a.data.startedAt)[0]?.id, [docs, me.id]);
}

// Where the archive begins.
import { useMemo } from 'react';
import { useCollection, useSpace } from '@/core/sdk';
import { raftDayKey } from '@/kits/word-duo-kit';
import { DAILY_COLL } from '../config';
import { firstDay } from '../logic/day';
import { isDayKey } from '../logic/ring';
import type { DayKey } from '../types';

export function useFirstDay(): { first: DayKey; loading: boolean } {
  const space = useSpace();
  const { docs, loading } = useCollection(DAILY_COLL);
  const founded = raftDayKey(space.createdAt);
  const first = useMemo(() => firstDay(founded, docs.map((d) => d.id.slice(2)).filter(isDayKey)), [founded, docs]);
  return { first, loading };
}

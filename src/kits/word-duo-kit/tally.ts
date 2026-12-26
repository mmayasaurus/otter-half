// The "days we both played" tally and personal bests (spec 4.7). Both only ever grow or improve.
import { useCallback, useMemo } from 'react';
import { useCollection } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { cached, realIO, type DuoIO } from './io';
import { currentConfig, pastDayKey, useRaftDay } from './raft-day';
import type { BothPlayedTally, DayKey, MemberId } from './types';
import { checkId, isRecord } from './validate';

export const tallyColl = (moduleId: string): string => `${checkId(moduleId, 'module id')}.tally`;
export const bestId = (memberId: MemberId): string => `best.${memberId}`;

export function readTally(docs: readonly Doc<unknown>[], today: DayKey): { days: number; today: boolean } {
  let days = 0;
  let hasToday = false;
  for (const doc of docs) {
    if (!/^y\d{4}$/.test(doc.id) || !isRecord(doc.data) || !isRecord(doc.data.d)) continue;
    days += Object.keys(doc.data.d).length;
    if (doc.id === `y${today.slice(0, 4)}` && doc.data.d[today.slice(5)] !== undefined) hasToday = true;
  }
  return { days, today: hasToday };
}

/** Count the Raft day that `at` belongs to; today when it is left out. Counting a day twice changes nothing. */
export async function markDayCore(io: DuoIO, moduleId: string, at = io.now()): Promise<void> {
  const day = pastDayKey(at, io.now(), currentConfig(io));
  await io.db.merge(tallyColl(moduleId), `y${day.slice(0, 4)}`, { d: { [day.slice(5)]: 1 } });
}

/**
 * Compare with my stored best and keep the better one. The first value only sets the baseline.
 * Returns whether an existing best was beaten.
 */
export async function recordBestCore(io: DuoIO, moduleId: string, key: string, value: number, higherIsBetter: boolean): Promise<boolean> {
  if (!Number.isFinite(value)) return false;
  const coll = tallyColl(moduleId);
  await cached(io, coll);
  const id = bestId(io.me.id);
  const data = io.db.get<{ b?: Record<string, number> }>(coll, id)?.data;
  const old = data?.b?.[key];
  const first = typeof old !== 'number';
  if (!first && !(higherIsBetter ? value > old : value < old)) return false;
  await io.db.merge(coll, id, { b: { [key]: value } });
  return !first;
}

export function useBothPlayedTally(moduleId: string): BothPlayedTally {
  const { docs } = useCollection<unknown>(tallyColl(moduleId));
  const { dayKey } = useRaftDay();
  const { days, today } = useMemo(() => readTally(docs, dayKey), [docs, dayKey]);
  const markToday = useCallback(async () => markDayCore(realIO(), moduleId), [moduleId]);
  return useMemo(() => ({ days, today, markToday }), [days, today, markToday]);
}

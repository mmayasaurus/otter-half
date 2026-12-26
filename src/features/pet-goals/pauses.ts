// The days my goals were off the tide: one small private document per pause. My partner's phone never holds them.
import { useMemo } from 'react';
import { db, useCollection } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import type { CareItem } from '@/kits/pet-cove-kit';
import { addDays } from './logic/dates';
import type { LocalDay } from './logic/dates';
import { PAUSE_KEEP_DAYS, endedPauses, pauseId } from './logic/pauses';
import type { Pause } from './logic/pauses';

const PAUSES = 'pet-goals.pauses';

export function usePauses(): Pause[] {
  const { docs } = useCollection<Pause>(PAUSES);
  return useMemo(() => docs.map((d) => d.data), [docs]);
}

const known = async (): Promise<Pause[]> => {
  await db.load(PAUSES);
  return db.list<Pause>(PAUSES).map((d) => d.data);
};

/** The goal is back on the tide from today. */
export async function endPause(item: CareItem, today: LocalDay): Promise<void> {
  const { drop, shorten } = endedPauses(item, await known(), today);
  await Promise.all([
    ...drop.map((p) => db.del(PAUSES, pauseId(p))),
    ...shorten.map((p) => db.merge(PAUSES, pauseId(p), { until: today })),
  ]);
}

/** The goal leaves the tide today, until `until`. Takes the place of whatever pause it was in. */
export async function beginPause(item: CareItem, today: LocalDay, until: LocalDay, aside: boolean): Promise<void> {
  await endPause(item, today);
  const pause: Pause = { itemId: item.id, from: today, until, ...(aside ? { aside: true as const } : {}) };
  await db.set(PAUSES, pauseId(pause), pause as unknown as Json, { private: true });
}

/** Forget pauses too old to matter. */
export async function sweepPauses(today: LocalDay): Promise<void> {
  const before = addDays(today, -PAUSE_KEEP_DAYS);
  await Promise.all((await known()).filter((p) => p.until < before).map((p) => db.del(PAUSES, pauseId(p))));
}

// Steps: 3 a local day, banked up to a cap. Accrual is derived on read and stored with the next spend.
import { DOC_V, OFF_PATH_FULL_XP_RUNS, STEPS_CAP, STEPS_PER_DAY } from './constants';
import type { Campaign, DayKey, StepsDoc } from './types';
import type { MemberId } from '@/kits/rpg-engine';

export type DayDiff = (a: DayKey, b: DayKey) => number;

export const stepsCap = (camp: Pick<Campaign, 'settings'> | null | undefined): number =>
  STEPS_CAP[camp?.settings.pace ?? 'daily'] ?? STEPS_CAP.daily;

/** What the document would say if it were written today. The same object comes back when nothing accrued. */
export function accrue(doc: StepsDoc | undefined, memberId: MemberId, today: DayKey, cap: number, dayDiff: DayDiff): StepsDoc {
  if (!doc) return { v: DOC_V.steps, memberId, banked: STEPS_PER_DAY, day: today, spent: 0 };
  const days = Math.max(0, dayDiff(doc.day, today));
  if (!days) return doc;
  return { ...doc, banked: Math.max(doc.banked, Math.min(cap, doc.banked + STEPS_PER_DAY * days)), day: today };
}

/** Off-path runs this member opened alone today. */
export const offPathToday = (doc: StepsDoc | undefined, today: DayKey): number =>
  doc?.offPathDay === today ? doc.offPathN ?? 0 : 0;

export const offPathPct = (openedToday: number): 50 | 100 => (openedToday >= OFF_PATH_FULL_XP_RUNS ? 50 : 100);

/** Steps a node costs its opener. */
export function stepCost(i: { partnerHere: boolean; together: boolean; far: boolean; paid: boolean }): 0 | 1 {
  return i.partnerHere || i.together || i.far || i.paid ? 0 : 1;
}

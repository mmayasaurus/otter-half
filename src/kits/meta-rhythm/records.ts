// Read-only views of the day documents for other kits: counts, never identities.
import { today } from './clock';
import { dayRange, diffDays } from './daykey';
import { dayRecord, markFor } from './marks';
import { crew } from './platform';
import { dayDoc, myRhythm, whenLoaded } from './store';
import type { DayKey, DayMark, DayRecord } from './types';

/** Every label from `from` to `to`, both included. */
export function dayRecords(from: DayKey, to: DayKey): DayRecord[] {
  const members = crew()?.members ?? [];
  return dayRange(from, to).map((day) => dayRecord(day, dayDoc(day), members));
}
export async function fetchDayRecords(from: DayKey, to: DayKey): Promise<DayRecord[]> {
  await whenLoaded();
  return dayRecords(from, to);
}
/** The chart's mark for each of these labels, in the same order. */
export function marksFor(days: readonly DayKey[]): DayMark[] {
  const members = crew()?.members ?? [];
  return days.map((day) => markFor(dayDoc(day), members));
}
/** Whole days since my last stamp; null when I never stamped. Only this phone knows it. */
export function myDaysSinceLastStamp(): number | null {
  const last = myRhythm().lastStampDay;
  return last ? Math.max(0, diffDays(today(), last)) : null;
}

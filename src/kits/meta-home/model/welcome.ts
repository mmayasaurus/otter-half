// How long I was away, in days, decides the welcome-back state (spec 4.14). Private: nobody else ever learns it.
import { COLL, HOME } from '../config';
import { port } from '../port';
import { createStore } from '../store';
import type { DayKey } from '../types';
import { patchMe, readMe } from './useMe';

/** The local day the welcome-back moment belongs to, or null. */
export const welcomeDay = createStore<DayKey | null>(null);
let checked: string | null = null;

/** Once per member and local day: compare with the last day I was here, then remember today. */
export async function checkAbsence(): Promise<void> {
  const p = port();
  const me = p.me();
  if (!me) return;
  const today = p.day();
  const key = `${me.id}|${today}`;
  if (checked === key) return;
  checked = key;
  await p.db.load(COLL.me);
  const last = readMe().lastOpenDay;
  if (last === null && !p.online()) {
    checked = null; // an empty cache without signal says nothing; asked again once there is some
    return;
  }
  if (last === today) return;
  if (last !== null && p.dayDiff(today, last) >= HOME.ABSENCE_DAYS) welcomeDay.set(today);
  patchMe({ lastOpenDay: today });
}

/** Tests and the demo page only. */
export function resetWelcome(): void {
  checked = null;
  welcomeDay.set(null);
}

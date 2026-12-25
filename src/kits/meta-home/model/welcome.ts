// The absence fallback (spec 4.14): used only when no welcome-back hook is wired in.
import { COLL, HOME } from '../config';
import { port } from '../port';
import { createStore } from '../store';
import type { DayKey } from '../types';
import { patchMe, readMe } from './useMe';

/** The local day the welcome-back moment belongs to, or null. */
export const welcomeDay = createStore<DayKey | null>(null);
let checked: string | null = null;

/** Once per app start and member: compare with the last day I was here, then remember today. Private only. */
export async function checkAbsence(): Promise<void> {
  const p = port();
  const me = p.me();
  if (!me || checked === me.id) return;
  checked = me.id;
  await p.db.load(COLL.me);
  const today = p.day();
  const last = readMe().lastOpenDay;
  if (last === today) return;
  if (last !== null && p.dayDiff(today, last) >= HOME.ABSENCE_DAYS) welcomeDay.set(today);
  patchMe({ lastOpenDay: today });
}

/** Tests and the demo page only. */
export function resetWelcome(): void {
  checked = null;
  welcomeDay.set(null);
}

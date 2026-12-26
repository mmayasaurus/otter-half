// How long I was away, in days, decides the welcome-back state (spec 4.14). Private: nobody else ever learns it.
import { COLL, HOME } from '../config';
import { port } from '../port';
import { patchMe, readMe } from './useMe';

let checked: string | null = null;

/**
 * Once per member and local day: compare with the last day I was here, then remember today. The moment itself is kept
 * in the same private note, so that it is still there when the app is opened again the same day.
 */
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
  const back = last !== null && p.dayDiff(today, last) >= HOME.ABSENCE_DAYS;
  patchMe({ lastOpenDay: today, welcomeDay: back ? today : null });
}

/** Tests and the demo page only. */
export function resetWelcome(): void {
  checked = null;
}

// The dev-only clock (spec 11): `?clock=HH:MM` moves the local clock the scene and the evening rules read, and
// `&day=1` moves the local day as well, so a two-phone run can reach "the morning after" a night that was really
// held today. Production builds never look at it. Stored timestamps always use the real clock.
import { parseClock } from './night';

const DAY_MS = 86_400_000;
let offsetMs = 0;

/** The shift in ms that makes `at` read as the wanted local time. Pure. */
export function clockOffset(search: string, at: number): number | null {
  const q = new URLSearchParams(search);
  const minutes = parseClock(q.get('clock'));
  if (minutes === null) return null;
  const local = new Date(at);
  const target = new Date(at);
  target.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  const days = Number(q.get('day') ?? 0);
  return target.getTime() - local.getTime() + (Number.isInteger(days) && Math.abs(days) <= 7 ? days * DAY_MS : 0);
}

/** Read the override once per page load; it then stays while the person moves around inside the module. */
export function readDevClock(search: string, at: number): void {
  if (!import.meta.env.DEV) return;
  const next = clockOffset(search, at);
  if (next !== null) offsetMs = next;
}

export const shownTime = (at: number): number => at + offsetMs;

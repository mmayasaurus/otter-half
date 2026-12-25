// The one shared date: what may be saved, and the plain note about its latest change (spec 4.3).
import type { LocalDay, MemberId } from '@/kits/us-common-kit';
import { addYears, isRealDay } from './days';
import { longDay } from './words';

/** The latest change of the together-since date. Shared, and shown to both. */
export interface SinceNote {
  from: LocalDay | null;
  to: LocalDay | null;
  /** null when the date was changed somewhere that keeps no name (the kit's profile sheet, Calendar). */
  by: MemberId | null;
  at: number;
  /** How many changes so far, this one included. */
  n: number;
}

const DAY_MS = 86_400_000;
const LINE_DAYS = 14;
export const SINCE_YEARS_BACK = 80;

export const earliestSince = (today: LocalDay): LocalDay => addYears(today, -SINCE_YEARS_BACK);

export type SinceProblem = 'empty' | 'unreal' | 'future' | 'too-far';

export function sinceProblem(value: string, today: LocalDay): SinceProblem | null {
  if (!value) return 'empty';
  if (!isRealDay(value)) return 'unreal';
  if (value > today) return 'future';
  return value < earliestSince(today) ? 'too-far' : null;
}

export function noteFor(from: LocalDay | null, to: LocalDay | null, by: MemberId | null, previous: SinceNote | null, at: number): SinceNote {
  return { from, to, by, at, n: (previous?.n ?? 0) + 1 };
}

/** The note to write when the stored date no longer matches the last note, or null when they agree. */
export function reconcileNote(current: LocalDay | null, note: SinceNote | null, at: number): SinceNote | null {
  const known = note?.to ?? null;
  return current === known ? null : noteFor(known, current, null, note, at);
}

/** "Sam changed this from …", for two weeks after a change. The first time a date is set says nothing. */
export function changeLine(
  note: SinceNote | null,
  current: LocalDay | null,
  names: { meId: MemberId; partnerId?: MemberId; partnerName?: string },
  at: number,
): { text: string; at: number } | null {
  if (!note || note.from === null || note.to !== current || at - note.at >= LINE_DAYS * DAY_MS) return null;
  const who = note.by === names.meId ? 'You' : note.by !== null && note.by === names.partnerId ? names.partnerName : undefined;
  if (note.to === null) return { text: who ? `${who} cleared the date` : 'The date was cleared', at: note.at };
  const from = longDay(note.from);
  return { text: who ? `${who} changed this from ${from}` : `Changed from ${from}`, at: note.at };
}

/** A date that was moved in the last week pays nothing on the spot. */
export function recentlyMoved(note: SinceNote | null, at: number): boolean {
  return note !== null && note.n > 1 && at - note.at < 7 * DAY_MS;
}

// The private dip log: which reveals I have opened and which days I waved on (spec 5.1). Pure.
import { dayNumber, diffDays, isDayKey } from './dayMath';
import type { Seen } from './dipState';

/** `arcade-daily-dip.log/<memberId>` — private to its member. */
export interface MyDipLog {
  seen?: Record<string, 'solo' | 'pair'>;
  waved?: Record<string, true>;
}

/** A JSON merge patch: `null` removes a key. */
export interface DipLogPatch {
  seen?: Record<string, 'solo' | 'pair' | null>;
  waved?: Record<string, true | null>;
}

export const LOG_KEEP_DAYS = 14;

/** Older than the log remembers. Those days open at their final frame. */
export function beyondLog(raftDay: string, today: string): boolean {
  return diffDays(today, raftDay) > LOG_KEEP_DAYS;
}

export function seenLevel(log: MyDipLog | undefined, raftDay: string, today: string): Seen {
  if (beyondLog(raftDay, today)) return 'pair';
  const level = log?.seen?.[raftDay];
  return level === 'pair' || level === 'solo' ? level : 'none';
}

export function hasWaved(log: MyDipLog | undefined, raftDay: string): boolean {
  return log?.waved?.[raftDay] === true;
}

function staleKeys(record: Record<string, unknown> | undefined, today: string): string[] {
  return Object.keys(record ?? {}).filter((key) => !isDayKey(key) || dayNumber(today) - dayNumber(key) > LOG_KEEP_DAYS);
}

/** Nulls for every key older than 14 days (and for anything that is not a day). Empty when there is nothing to drop. */
export function pruneLog(log: MyDipLog | undefined, today: string): DipLogPatch {
  const patch: DipLogPatch = {};
  const seen = staleKeys(log?.seen, today);
  const waved = staleKeys(log?.waved, today);
  if (seen.length) patch.seen = Object.fromEntries(seen.map((key) => [key, null]));
  if (waved.length) patch.waved = Object.fromEntries(waved.map((key) => [key, null]));
  return patch;
}

/** The write for "I have opened this reveal", or undefined when it would change nothing. 'pair' never goes back to 'solo'. */
export function markSeenPatch(
  log: MyDipLog | undefined, raftDay: string, level: 'solo' | 'pair', today: string,
): DipLogPatch | undefined {
  if (!isDayKey(raftDay) || beyondLog(raftDay, today)) return undefined;
  const current = log?.seen?.[raftDay];
  if (current === level || current === 'pair') return undefined;
  const pruned = pruneLog(log, today);
  return { ...pruned, seen: { ...pruned.seen, [raftDay]: level } };
}

export function markWavedPatch(log: MyDipLog | undefined, raftDay: string, today: string): DipLogPatch | undefined {
  if (!isDayKey(raftDay) || hasWaved(log, raftDay)) return undefined;
  const pruned = pruneLog(log, today);
  return { ...pruned, waved: { ...pruned.waved, [raftDay]: true } };
}

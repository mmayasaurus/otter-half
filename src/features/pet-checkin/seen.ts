// What I have already looked at. Private to me: my partner never learns what I have opened (spec 4.10). Pure.
import { SHARE_KEEP_DAYS } from './share';

export interface Seen {
  /** newest shared entry of my partner's I have seen */
  shareId: string;
  /** everything up to here counts as seen, on every entry (the single marker of the first version) */
  reactAt: number;
  /** per entry of mine: the newest reaction I have seen on it */
  by?: Record<string, number>;
}
export const NOTHING_SEEN: Seen = { shareId: '', reactAt: 0 };

const DAY_MS = 86_400_000;
/** The newest reaction already seen on one entry. Opening one entry says nothing about the others. */
export const seenOn = (seen: Seen, entryId: string): number => Math.max(seen.reactAt, seen.by?.[entryId] ?? 0);

/** Marks one entry as seen up to `at`, or returns the same object when that is no news. */
export function markSeen(seen: Seen, entryId: string, at: number, now: number): Seen {
  if (at <= seenOn(seen, entryId)) return seen;
  // An entry whose last reaction is older than the life of a share has none left to be new.
  const old = now - (SHARE_KEEP_DAYS + 2) * DAY_MS;
  const by = Object.fromEntries(Object.entries(seen.by ?? {}).filter(([, t]) => t > old));
  return { ...seen, by: { ...by, [entryId]: at } };
}

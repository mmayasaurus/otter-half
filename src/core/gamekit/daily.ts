// dailySeed(): the seed for "today's puzzle" — identical on both partners' phones for the same
// local calendar day and the same Raft, different for every other couple and every other day.

import { now, session } from '@/core/sdk';
import { seedFrom } from './rng';

/** The local calendar day of a timestamp as 'YYYY-MM-DD' (the date the player sees on their phone). */
export function localDayKey(epochMs: number): string {
  const d = new Date(epochMs);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${y}-${m < 10 ? '0' : ''}${m}-${day < 10 ? '0' : ''}${day}`;
}

/**
 * The pure rule behind `dailySeed`: a uint32 from (Raft id, day key, optional key). Use it directly
 * when you already hold a day key — e.g. to replay yesterday's puzzle, or in tests.
 */
export function dailySeedFor(spaceId: string, dayKey: string, key: string | number = ''): number {
  return seedFrom('daily', spaceId, dayKey, key);
}

/**
 * Seed for today. `key` separates different daily things: `dailySeed('word-tide-table')`,
 * `dailySeed('arcade-blocks:hard')`. Uses the server-synchronised clock, so a phone with a wrong
 * clock still agrees with its partner; the day rolls over at local midnight.
 *
 *     const r = rng(dailySeed('arcade-blocks'));
 */
export function dailySeed(key: string | number = ''): number {
  let spaceId = '';
  try {
    spaceId = session.get().space?.id ?? '';
  } catch {
    /* signed out or the session is not ready: fall back to a Raft-less (still daily) seed */
  }
  return dailySeedFor(spaceId, localDayKey(now()), key);
}

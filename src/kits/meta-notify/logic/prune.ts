// What may be tidied away, once a day per device (spec 4.13). Pure: reads shared fields only, never read marks.
import { NOTIFY_CONFIG } from '../config';
import type { MemberId, MomentExtraDoc, NoticeExtraDoc } from '../types';

const DAY = 86_400_000;

/**
 * The kit's documents beside MY inbox items that no longer exist. (The items themselves expire in the services.)
 * A day of grace covers an item that is still on its way.
 */
export function orphanExtras(
  extras: readonly NoticeExtraDoc[],
  isLive: (extra: NoticeExtraDoc) => boolean,
  me: MemberId,
  now: number,
  max: number = NOTIFY_CONFIG.prune.maxDeletesPerRun,
): string[] {
  return extras
    .filter((e) => e.to === me && now - e.at > DAY && !isLive(e))
    .sort((a, b) => a.at - b.at)
    .slice(0, max)
    .map((e) => e.id);
}

/** Moments past their season: weight 1 after 90 days, weight 2 after 400, weight 3 never. Oldest first. */
export function settledMoments(
  moments: readonly MomentExtraDoc[],
  now: number,
  max: number = NOTIFY_CONFIG.prune.maxDeletesPerRun,
): MomentExtraDoc[] {
  return moments
    .filter((m) => {
      const keep = NOTIFY_CONFIG.feed.keepDays[m.weight];
      return keep !== null && keep !== undefined && now - m.at > keep * DAY;
    })
    .sort((a, b) => a.at - b.at)
    .slice(0, max);
}

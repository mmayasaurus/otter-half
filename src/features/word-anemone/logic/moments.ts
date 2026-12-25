// What a confirmed claim (or a visit) sets off. Pure: it only names the effects, hooks/useMoments.ts runs them.
import { FINISH_RANK, TOGETHER_RANK } from '../config';
import type { FoundDoc, MeDoc, MemberId, Rank } from '../types';
import type { Tide } from './score';

export type Moment = 'finish' | 'together' | 'tally' | 'king';

/** The day's first full bloom is news; later ones are only a celebration. `earlier` is the ring without `find`. */
export const isFirstBloom = (earlier: Tide, find: FoundDoc): boolean => find.bloom === true && earlier.blooms === 0;

/** Each rank is celebrated once per phone, whoever caused it. */
export const rankToCelebrate = (shown: number, rank: Rank): Rank | null => (rank > shown ? rank : null);

/**
 * What this member may still report about a daily ring, live or closed. Counts only confirmed words.
 * King Tide is reported by every phone that sees it (its key keeps the feed to one post): with two last words
 * claimed at the same moment, neither phone's own claim completes the ring.
 */
export function momentsOwed(tide: Tide, me: MemberId, partner: MemberId | null, reported: MeDoc['reported']): Moment[] {
  const mine = tide.counts[me] ?? 0;
  const theirs = partner ? (tide.counts[partner] ?? 0) : 0;
  const out: Moment[] = [];
  if (tide.rank >= FINISH_RANK && mine > 0 && !reported?.finish) out.push('finish');
  if (mine > 0 && theirs > 0) {
    if (tide.rank >= TOGETHER_RANK && !reported?.together) out.push('together');
    out.push('tally');
  }
  if (tide.rank === 7) out.push('king');
  return out;
}

/** Should leaving the ring tell the partner about a new rank? */
export function rankToTell(input: { rank: Rank; told: number; claimed: boolean; paired: boolean }): Rank | null {
  return input.paired && input.claimed && input.rank > 1 && input.rank > input.told ? input.rank : null;
}

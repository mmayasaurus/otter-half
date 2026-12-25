// What a confirmed claim (or a visit) sets off. Pure: it only names the effects, hooks/useMoments.ts runs them.
import { FINISH_RANK, TOGETHER_RANK } from '../config';
import type { FoundDoc, MeDoc, MemberId, Rank } from '../types';
import type { Tide } from './score';

export type Moment =
  | { type: 'rank'; rank: Rank }
  | { type: 'bloom'; first: boolean }
  | { type: 'king' }
  | { type: 'finish' }
  | { type: 'together' }
  | { type: 'tally' };

/** After one of my claims was confirmed. `before` is the same ring without that word. */
export function momentsForClaim(before: Tide, after: Tide, find: FoundDoc): Moment[] {
  const out: Moment[] = [];
  if (find.bloom) out.push({ type: 'bloom', first: before.blooms === 0 });
  if (after.rank > before.rank) out.push(after.rank === 7 ? { type: 'king' } : { type: 'rank', rank: after.rank });
  return out;
}

/** What this member may still report about a daily ring, live or closed. Counts only confirmed words. */
export function momentsOwed(tide: Tide, me: MemberId, partner: MemberId | null, reported: MeDoc['reported']): Moment[] {
  const mine = tide.counts[me] ?? 0;
  const theirs = partner ? (tide.counts[partner] ?? 0) : 0;
  const out: Moment[] = [];
  if (tide.rank >= FINISH_RANK && mine > 0 && !reported?.finish) out.push({ type: 'finish' });
  if (mine > 0 && theirs > 0) {
    if (tide.rank >= TOGETHER_RANK && !reported?.together) out.push({ type: 'together' });
    out.push({ type: 'tally' });
  }
  return out;
}

/** Should leaving the ring tell the partner about a new rank? */
export function rankToTell(input: { rank: Rank; told: number; claimed: boolean; paired: boolean }): Rank | null {
  return input.paired && input.claimed && input.rank > 1 && input.rank > input.told ? input.rank : null;
}

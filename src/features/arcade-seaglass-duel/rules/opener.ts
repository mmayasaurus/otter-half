// Who opens the next board, and which finished boards still tie a knot (spec 4.2 and 4.5). Pure.
import { AI_PLAYER, type MatchDoc } from '@/core/match/game';
import { GAME_ID, ROPE_DAYS } from './constants';

type MatchLike = Pick<MatchDoc, 'players' | 'startedAt'>;
interface ViewLike { data: MatchLike }

/** The newest match against the partner; practice boards never count. */
export function lastPartnerMatch(active: readonly ViewLike[], finished: readonly ViewLike[]): MatchLike | undefined {
  let last: MatchLike | undefined;
  for (const { data } of [...active, ...finished]) {
    if (data.players.includes(AI_PLAYER)) continue;
    if (!last || data.startedAt > last.startedAt) last = data;
  }
  return last;
}

/** Whoever sat second last time opens; the creator opens the very first one. */
export function nextOpener(last: Pick<MatchDoc, 'players'> | undefined, me: string): 'me' | 'partner' {
  if (!last) return 'me';
  return last.players[0] === me ? 'partner' : 'me';
}

export interface RopeOutcome { gameId: typeof GAME_ID; kind: 'versus'; winner: string; key: string }

/** What a finished board says to the weekly rope; null when it must not move it. */
export function ropeOutcome(
  matchId: string,
  match: Pick<MatchDoc, 'players' | 'status' | 'result' | 'finishedAt'>,
  at: number,
): RopeOutcome | null {
  const { players, status, result, finishedAt } = match;
  if (status !== 'finished' || !result || result.reason === 'resign' || players.includes(AI_PLAYER)) return null;
  if (finishedAt === null || at - finishedAt > ROPE_DAYS * 86_400_000) return null;
  const { winner } = result;
  if (winner !== 0 && winner !== 1 && winner !== 'draw') return null;
  return { gameId: GAME_ID, kind: 'versus', winner: winner === 'draw' ? 'tie' : players[winner], key: `pass:${matchId}` };
}

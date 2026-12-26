// What an unopened shell still hides (spec 4.10): the reveal comes first, everywhere on this screen. Pure.
import { diffDays } from './dayMath';
import type { DipState, Seen } from './dipState';
import { LOG_KEEP_DAYS } from './log';
import type { ShoreDay } from './shoreline';

/** Days you both dipped whose shells I have not opened, in the order given. Today belongs to the Today card. */
export function unopenedDays(days: readonly ShoreDay[], today: string, seenOf: (raftDay: string) => Seen): ShoreDay[] {
  return days.filter((d) => {
    const age = diffDays(today, d.raftDay);
    return age > 0 && age <= LOG_KEEP_DAYS && seenOf(d.raftDay) !== 'pair';
  });
}

/**
 * Games whose partner and Raft bests stay under a shell: a new best would give the score away. It covers the whole game
 * whether or not a best was set, because a cell that is hidden only sometimes says as much as the number.
 */
export function veiledGames(today: { gameId: string; state?: DipState } | undefined, unopened: readonly ShoreDay[]): ReadonlySet<string> {
  const games = new Set(unopened.map((d) => d.gameId));
  // No state yet means my log is still being read, so nobody knows whether I have looked.
  if (today && (today.state === undefined || today.state === 'pair-ready')) games.add(today.gameId);
  return games;
}

// Where turn data comes from; nothing else in the Sandbar knows (spec 4.1.6). The Match kit lists the matches of
// other modules in which it is my move, straight from the matches themselves, so a turn leaves the stack the moment
// the move is made, whatever became of its notice.
import { useMemo } from 'react';
import { useMyTurns, type OpenTurn } from '@/core/match';
import { useAvailableGames } from '@/kits/party-play-kit';
import type { ModuleId, TurnRef } from '../model/types';

/** The Match kit's game ids: the module id, or `<module>.<game>` where a module has other ways to play as well. */
export const TURN_GAMES: readonly string[] = [
  'party-dare-share', 'party-fishy.tails', 'party-twenty', 'party-yarn', 'party-doodle', 'party-emoji', 'party-trivia.climb',
];

const moduleOf = (gameId: string): ModuleId => gameId.split('.')[0]!;

/** Only games that are here: each one named costs a look at its whole match collection. */
export const turnGamesOf = (available: readonly { id: ModuleId }[]): string[] =>
  TURN_GAMES.filter((id) => available.some((g) => g.id === moduleOf(id)));

/** One ref per match, by module. A match that is already in the stack as a session is not counted again. */
export function turnRefsFrom(turns: readonly OpenTurn[], sessionIdsByModule: Readonly<Record<ModuleId, readonly string[]>>): Record<ModuleId, TurnRef[]> {
  const out: Record<ModuleId, TurnRef[]> = {};
  for (const t of turns) {
    if ((sessionIdsByModule[t.feature] ?? []).includes(t.matchId)) continue;
    const refs = (out[t.feature] ??= []);
    if (!refs.some((r) => r.link === t.link)) refs.push({ id: t.matchId, at: t.at, link: t.link });
  }
  return out;
}

export function useTurnRefs(sessionIdsByModule: Readonly<Record<ModuleId, readonly string[]>>): Record<ModuleId, TurnRef[]> {
  const games = useAvailableGames();
  const turns = useMyTurns(useMemo(() => turnGamesOf(games), [games]));
  return useMemo(() => turnRefsFrom(turns, sessionIdsByModule), [turns, sessionIdsByModule]);
}

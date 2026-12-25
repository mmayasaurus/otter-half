// The kit's operations for code outside React (create a match and play its first move in one go, …).
import { session } from '@/core/sdk';
import type { ActionResult, CreateOptions, Who } from './engine';
import type { Game } from './game';
import { engine } from './runtime';

export interface MatchActions<M, C> {
  /** Start a match. `result.id` is the new match. */
  create(opts: CreateOptions<C>): Promise<ActionResult>;
  play(matchId: string, move: M): Promise<ActionResult>;
  resign(matchId: string): Promise<ActionResult>;
  callOff(matchId: string): Promise<ActionResult>;
  rematch(matchId: string): Promise<ActionResult>;
  /** Absolute in-app link of a match (for notifications and activity items of your own). */
  link(matchId: string): string;
}

/**
 * Create, play, resign … without a hook, for the signed-in member. Every call resolves with
 * `{ ok: true, id, match }` or `{ ok: false, reason, message }`; expected problems never reject.
 */
export function matchActions<S, M, C>(game: Game<S, M, C>): MatchActions<M, C> {
  const who = (): Who => {
    const { me } = session.get();
    if (!me) throw new Error('matchActions needs a signed-in session');
    return { id: me.id, name: me.name };
  };
  return {
    create: async (opts) => {
      const { partner } = session.get();
      return engine.create(game, who(), partner ? { id: partner.id, name: partner.name } : null, opts);
    },
    play: async (id, move) => engine.play(game, id, who(), move),
    resign: async (id) => engine.resign(game, id, who()),
    callOff: async (id) => engine.callOff(game, id, who()),
    rematch: async (id) => engine.rematch(game, id, who()),
    link: (id) => engine.matchLink(game, id),
  };
}

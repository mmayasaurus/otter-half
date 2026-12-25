// The one seed helper that needs the current Raft (spec 3.2).
import { session } from '@/core/sdk';
import { dailySeedFor } from '../logic/seeds';
import type { ArcadeGameId, Seed } from '../types';

/** The daily seed of this Raft for a day, game and variant: identical on both phones. */
export function dailySeed(raftDay: string, gameId: ArcadeGameId, variantId: string): Seed {
  return dailySeedFor(session.get().space?.id ?? '', raftDay, gameId, variantId);
}

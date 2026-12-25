// Who dips first in the next hunt with my partner. The creator always sits in seat 0.
import type { Seat } from '@/core/match/game';

export interface PastHunt {
  id: string;
  players: readonly string[];
  starter: Seat;
}

/** Seat of the next starter: whoever did not start last time; in a first hunt, the one who did not create it. */
export function nextStarter(hunts: readonly PastHunt[], creatorId: string, partnerId: string): Seat {
  let last: PastHunt | undefined;
  for (const h of hunts) {
    if (h.players.includes(creatorId) && h.players.includes(partnerId) && (!last || h.id > last.id)) last = h;
  }
  if (!last) return 1;
  return last.players[last.starter] === creatorId ? 1 : 0;
}

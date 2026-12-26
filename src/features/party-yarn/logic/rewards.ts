// Which of my lines are paid today (spec 7.1). Pure.
import { authorOf } from './rules';
import type { MemberId, Yarn } from './types';

/** The 1-based rank of each line I wrote on `today`, oldest first across every yarn. */
export function rewardSlots(yarns: readonly Yarn[], me: MemberId, today: string, keyOf: (ms: number) => string): { slot: number; matchId: string; turn: number }[] {
  return yarns
    .flatMap((y) => y.state.ats.map((at, i) => ({ at, matchId: y.id, turn: i + 1, by: authorOf(i + 1, y.config.starter, y.players) })))
    .filter((l) => l.by === me && keyOf(l.at) === today)
    .sort((a, b) => a.at - b.at || (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : a.turn - b.turn))
    .map((l, i) => ({ slot: i + 1, matchId: l.matchId, turn: l.turn }));
}

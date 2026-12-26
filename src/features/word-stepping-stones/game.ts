// The Relay as a Match kit game (spec 5.3).
import { defineGame } from '@/core/match/game';
import { relayMove, relayResult, relaySetup } from './rules';
import type { RelayConfig, RelayMove, RelayState } from './rules';

export const MODULE_ID = 'word-stepping-stones';

export const game = defineGame<RelayState, RelayMove, RelayConfig>({
  id: MODULE_ID,
  name: 'Stepping Stones',
  icon: '🪨',
  coop: true,
  setup: ({ config }) => relaySetup(config.x),
  turn: (s) => (s.end ? null : s.next),
  move: (s, m, seat) => relayMove(s, m, seat),
  result: relayResult,
  summary: (s) => `${s.x.start.toUpperCase()} → ${s.x.target.toUpperCase()} · step ${s.steps}`,
  minMoves: 2,
  staleDays: 21,
  // The Pearl belongs to a crossing at par, and is asked for on the finish card.
  rewards: { coopWinPearls: 0 },
});

// The Climb on the Match kit. The rules live in logic/climb.ts; finishPlay is the only place rewards come from.
import { defineGame } from '@/core/match/game';
import { climbReduce, climbStart, climbTurn, starsFor } from './logic/climb';
import type { ClimbCfg, ClimbMove, ClimbState, StepItem } from './logic/types';

export interface ClimbConfig { cfg: ClimbCfg; first: StepItem }

export const climbGame = defineGame<ClimbState, ClimbMove, ClimbConfig>({
  id: 'party-trivia.climb',
  name: 'the Climb',
  icon: '🧠',
  coop: true,
  setup: ({ config }) => climbStart(config.cfg, config.first),
  turn: climbTurn,
  move: (state, move, seat, { rng }) => climbReduce(state, move, seat, (list) => rng.shuffle(list)),
  result: (state) => (state.phase !== 'over' ? null : {
    winner: starsFor(state.cfg, state.best) > 0 ? 'both' : 'nobody',
    reason: state.end,
    scores: [state.best, state.best],
  }),
  summary: (state) => `Step ${state.step} · ${state.ropes} ${state.ropes === 1 ? 'rope' : 'ropes'}`,
  // Every move carries a whole question; `log` in the state is the record.
  historyLimit: 1,
  rewards: false,
  stats: false,
  feed: false,
});

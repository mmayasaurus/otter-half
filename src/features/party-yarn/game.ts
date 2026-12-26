// A yarn as a Match kit game (spec 5.1). The kit only keeps the turns: finishPlay is the one payer, poster and counter.
import { defineGame } from '@/core/match/game';
import { ICON, ID, STALE_DAYS, TITLE } from './config';
import { applyMove, noticeOf, resultOf, setupYarn, summaryOf, turnOf } from './logic/rules';
import type { YarnConfig, YarnMove, YarnState } from './logic/types';

export const yarnGame = defineGame<YarnState, YarnMove, YarnConfig>({
  id: ID,
  name: TITLE,
  icon: ICON,
  coop: true,
  staleDays: STALE_DAYS,
  historyLimit: 4,
  rewards: false,
  feed: false,
  stats: false,
  setup: ({ players, config }) => setupYarn(players, config),
  turn: turnOf,
  move: (s, m, seat, { now }) => applyMove(s, m, seat, now),
  result: resultOf,
  summary: summaryOf,
  notice: noticeOf,
});

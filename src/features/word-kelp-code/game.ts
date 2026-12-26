// The Match kit definition. Both partners close their board in one simultaneous step, in any order.
import { defineGame } from '@/core/match/game';
import { owns, t } from './copy';
import { closeBoard, outcome, setupState, whoIsOpen } from './rules';
import type { KelpConfig, KelpMove, KelpState } from './rules';

export const MODULE_ID = 'word-kelp-code';

export const game = defineGame<KelpState, KelpMove, KelpConfig>({
  id: MODULE_ID,
  name: 'Kelp Code',
  icon: '🌿',
  setup: ({ players, config }) => setupState(players, config),
  turn: whoIsOpen,
  move: (state, move, seat, { now }) => closeBoard(state, move, seat, now),
  result: outcome,
  summary: (s) => `${s.cfg.length} letters · ${s.seats.filter((x) => x.board.status !== 'open').length} of 2 boards in`,
  // The inbox must not tell the ending before the curtain opens, nor that a partner is done while my board is open.
  notice: ({ event, from, config, result, standard }) => {
    if (event === 'start') return { title: t('noticeReady', { mes: owns(from.name) }), body: t('noticeReadyBody', { n: config.length }) };
    if (event === 'over' && result?.reason !== 'resign') return { title: t('revealReady'), body: t('revealSub') };
    return event === 'half' ? null : standard;
  },
  // The kit would post the winner as soon as the first of us has watched. We post it when both have (`Chores`).
  feed: false,
  // The whole duel is one simultaneous step, so calling it off before that step is still a real resignation.
  minMoves: 0,
  historyLimit: 2,
  // An open duel never goes stale: nothing here is timed. History and averages need more than the usual 40.
  staleDays: Infinity,
  keepFinished: 300,
});

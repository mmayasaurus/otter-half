// Everything the table shell needs to run this game. The only file that knows about every other one.
import { createElement } from 'react';
import { BOARD_LOOKS } from '@/kits/table-board-kit';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { otherSeat, type BreakdownLine, type Seat } from '@/kits/table-core-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { COACH, RULES_PAGES, SCORE_LABELS, TEXT } from './content';
import { CLASSIC, featsOf, game, looseHits, onTarget, pebbles } from './rules';
import type { SeaEvent, SeaMove, SeaRules, SeaState } from './rules';
import { View } from './View';
import { DemoChart } from './Waters';

/** One quiet hint for whoever hesitates. It reads the masked view only. */
export function coach(view: SeaState, me: Seat): string | null {
  if (view.over || !view.sides[me].placed || !view.sides[otherSeat(me)].placed) return null;
  if (view.reply !== null) return COACH.reply;
  if (view.light[me] > 0) return COACH.light(view.light[me]);
  if (view.volleys[me] === 0) return COACH.firstAim(pebbles(view, me));
  return looseHits(view.sides[otherSeat(me)], view.size).length > 0 ? COACH.loose : null;
}

export function scoreLines(s: SeaState): BreakdownLine[] {
  const found = game.scores!(s);
  return [
    { label: SCORE_LABELS.found, values: [found[0], found[1]] },
    { label: SCORE_LABELS.volleys, values: [s.volleys[0], s.volleys[1]] },
    { label: SCORE_LABELS.onTarget, values: [onTarget(s, 0), onTarget(s, 1)] },
    { label: SCORE_LABELS.best, values: [s.best[0], s.best[1]] },
  ];
}

export const def: TableGameDef<SeaState, SeaMove, SeaEvent, SeaRules> = {
  game,
  ruleSpecs: [{ key: 'lastReply', kind: 'toggle', default: true, ...TEXT.lastReply }],
  presets: [{ id: 'classic', kind: 'classic', rules: CLASSIC, ...TEXT.classic }],
  headStarts: [
    { id: 'light-4', label: TEXT.headStart4, apply: () => ({}) }, // `setup` reads the Head Start itself
    { id: 'light-6', label: TEXT.headStart6, apply: () => ({}) },
  ],
  rulesPages: RULES_PAGES.map(({ title, body, demo }) => ({ title, body, ...(demo ? { demo: () => createElement(DemoChart, { id: demo }) } : {}) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines,
  feats: (final) => featsOf(final),
  coach,
  layout: {
    multiStep: true, cellPx: 41, minViewPx: 428, ownSounds: true, bothStatus: TEXT.bothStatus,
    primaryLabel: (view: SeaState, me) => (view.sides[me].placed ? TEXT.fire : TEXT.dropAnchor),
  },
  comfort: { looks: BOARD_LOOKS },
};

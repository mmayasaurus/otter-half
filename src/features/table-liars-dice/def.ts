// Everything the table shell needs to run this game.
import { createElement } from 'react';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import type { Seat } from '@/kits/table-core-kit';
import { DiceSkinPicker } from '@/kits/table-dice-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { COACH, DICE_RULE, HEAD_START, PAGES, PRESETS, TEXT } from './content';
import { Demo } from './parts/Demo';
import { featsOf, scoreLines, tallTales } from './report';
import { game, onTable } from './rules';
import type { LiarEvent, LiarMove, LiarRules, LiarState } from './rules';
import { View } from './View';

/** One quiet line for whoever hesitates. */
export function coach(view: LiarState, me: Seat): string | null {
  if (view.over) return null;
  return view.bids.length <= 1 ? COACH.see(view.left[me], onTable(view), view.wilds) : COACH.unsure;
}

export const def: TableGameDef<LiarState, LiarMove, LiarEvent, LiarRules> = {
  game,
  ruleSpecs: [{ key: 'dice', kind: 'choice', default: 5, ...DICE_RULE }],
  presets: [
    { id: 'classic', kind: 'classic', rules: {}, ...PRESETS.classic },
    { id: 'quick', kind: 'quick', rules: { dice: 3 }, ...PRESETS.quick },
  ],
  headStarts: [{ id: 'one-fewer', label: HEAD_START, apply: () => ({}) }], // `setup` reads the Head Start itself
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: () => createElement(Demo, { id: demo }) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines,
  luck: (_turns, final, names) => tallTales(final, names),
  feats: (final) => featsOf(final),
  coach,
  layout: { multiStep: true, cellPx: 48, primaryLabel: TEXT.bid, minViewPx: 404, ownSounds: true },
  comfort: { extra: DiceSkinPicker },
};

// Everything the table shell needs to run this game. The only file that knows about every other one.
import { BOARD_LOOKS } from '@/kits/table-board-kit';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { PAGES, PRESETS, coachLine } from './content';
import { demoOf } from './Demos';
import { featsOf, game, type CkEvent, type CkMove, type CkRules, type CkState } from './rules';
import { View } from './View';

export const def: TableGameDef<CkState, CkMove, CkEvent, CkRules> = {
  game,
  ruleSpecs: [],
  presets: PRESETS,
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: demoOf(demo) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  feats: (final) => featsOf(final),
  coach: coachLine,
  layout: { flipForSeat1: true, multiStep: false, cellPx: 41, minViewPx: 392, ownSounds: true },
  comfort: { looks: BOARD_LOOKS },
};

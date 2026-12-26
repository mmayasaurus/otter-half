// Everything the table shell needs to run this game. The only file that knows about every other one.
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { BOARD_LOOKS } from '@/kits/table-board-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { coachLine } from './coach';
import { PAGES, PRESETS, RULE_SPECS } from './content';
import { demoOf } from './Demo';
import { featsOf, game, scoreLines, type RvEvent, type RvMove, type RvRules, type RvState } from './rules';
import { View } from './View';

export const def: TableGameDef<RvState, RvMove, RvEvent, RvRules> = {
  game,
  ruleSpecs: RULE_SPECS,
  presets: PRESETS,
  rulesPages: PAGES.map(({ title, body, picture }) => ({ title, body, demo: demoOf(picture) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines,
  feats: (final) => featsOf(final),
  coach: coachLine,
  layout: { flipForSeat1: false, multiStep: false, cellPx: 41, minViewPx: 364, ownSounds: true },
  comfort: { looks: BOARD_LOOKS },
};

// Everything the table shell needs to run this game. The only file that knows about every other one.
import { BOARD_LOOKS } from '@/kits/table-board-kit';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { DiceSkinPicker } from '@/kits/table-dice-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { PRESETS, RULE_SPECS, coachLine } from './content';
import { RULES_PAGES } from './Demos';
import { luckOf, scoreLines } from './result';
import { featsOf, game, type BgEvent, type BgMove, type BgRules, type BgState } from './rules';
import { View } from './View';

export const def: TableGameDef<BgState, BgMove, BgEvent, BgRules> = {
  game,
  ruleSpecs: RULE_SPECS,
  presets: PRESETS,
  rulesPages: RULES_PAGES,
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines,
  luck: luckOf,
  feats: (final) => featsOf(final),
  coach: coachLine,
  layout: { flipForSeat1: true, multiStep: true, cellPx: 25, minViewPx: 400, hideWhoStarts: true, ownSounds: true },
  comfort: { looks: BOARD_LOOKS, extra: DiceSkinPicker },
};

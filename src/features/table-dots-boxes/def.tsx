// The single wiring point: everything the Table Shell needs to run Dots and Boxes.
import { BOARD_LOOKS, edgeHitPx } from '@/kits/table-board-kit';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { Demo } from './Demo';
import { View } from './View';
import { botSpec } from './bot';
import { coachLine } from './coach';
import { PAGES, PRESETS, RULE_SPECS } from './content';
import { featsOf, game } from './rules';
import type { DotsEvent, DotsMove, DotsRules, DotsState } from './rules';

export const def: TableGameDef<DotsState, DotsMove, DotsEvent, DotsRules> = {
  game,
  ruleSpecs: RULE_SPECS,
  presets: PRESETS,
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: () => <Demo script={demo} label={`Example: ${title}`} /> })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  coach: coachLine,
  feats: featsOf,
  layout: { cellPx: edgeHitPx(5), minViewPx: 388, ownSounds: true },
  comfort: { looks: BOARD_LOOKS },
};

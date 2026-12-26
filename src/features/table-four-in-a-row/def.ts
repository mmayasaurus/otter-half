// The one file that knows about every other file of this game. Must stay a module constant.
import { BOARD_LOOKS } from '@/kits/table-board-kit';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { coachLine } from './coach';
import { HEAD_START_LABEL, PAGES, PRESETS } from './content';
import { demos } from './demos';
import { CLASSIC, featsOf, game, type FourEvent, type FourMove, type FourRules, type FourState } from './rules';
import { View } from './View';

export const def: TableGameDef<FourState, FourMove, FourEvent, FourRules> = {
  game,
  ruleSpecs: [], // nothing to argue about in Classic
  presets: [{ id: 'classic', kind: 'classic', rules: CLASSIC, ...PRESETS.classic }],
  headStarts: [{ id: 'first-move', label: HEAD_START_LABEL, apply: () => ({}) }],
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, ...(demo ? { demo: demos[demo] } : {}) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  coach: coachLine,
  feats: (final) => featsOf(final),
  layout: { flipForSeat1: false, multiStep: false, cellPx: 46, minViewPx: 364, ownSounds: true },
  comfort: { looks: BOARD_LOOKS },
};

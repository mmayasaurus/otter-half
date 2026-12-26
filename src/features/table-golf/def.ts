// Everything the table shell needs to run this game. Wiring only.
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { CARD_OPTIONS } from '@/kits/table-cards-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { BOTH_STATUS, HEAD_START_LABEL, PAGES, PRESETS, RULE_SPECS } from './content';
import { demos } from './demos';
import { coachLine, featsOf, luckOf, scoreLines } from './report';
import { HEAD_START_ID, game } from './rules';
import type { GolfEvent, GolfMove, GolfRules, GolfState } from './rules';
import { View } from './View';

export const def: TableGameDef<GolfState, GolfMove, GolfEvent, GolfRules> = {
  game,
  ruleSpecs: RULE_SPECS,
  presets: PRESETS,
  headStarts: [{ id: HEAD_START_ID, label: HEAD_START_LABEL, apply: () => ({}) }], // `setup` reads the Head Start itself
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: demos[demo] })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines,
  luck: luckOf,
  feats: featsOf,
  coach: coachLine,
  layout: { flipForSeat1: false, multiStep: false, cellPx: 72, primaryLabel: 'Play', minViewPx: 328, ownSounds: true, bothStatus: BOTH_STATUS },
  comfort: { cards: CARD_OPTIONS },
};

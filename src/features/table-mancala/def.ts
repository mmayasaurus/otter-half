// Everything the table shell needs to run this game. The only file that knows about every other one.
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { BOARD_LOOKS } from '@/kits/table-board-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { HEAD_STARTS, PAGES, PRESETS, SEEDS_RULE } from './content';
import { demoOf } from './Demo';
import { coachLine, featsOf, game, scoreLines } from './rules';
import type { MancalaEvent, MancalaMove, MancalaRules, MancalaState } from './rules';
import { View } from './View';

export const def: TableGameDef<MancalaState, MancalaMove, MancalaEvent, MancalaRules> = {
  game,
  ruleSpecs: [
    {
      key: 'seeds', kind: 'choice', label: SEEDS_RULE.label, help: SEEDS_RULE.help, default: 4,
      options: [{ value: 3, label: SEEDS_RULE.three }, { value: 4, label: SEEDS_RULE.four }],
    },
  ],
  presets: [
    { id: 'classic', kind: 'classic', ...PRESETS.classic, rules: {} },
    { id: 'quick', kind: 'quick', ...PRESETS.quick, rules: { seeds: 3 } },
  ],
  // setup() reads which one was chosen; the rules themselves stay the same
  headStarts: (['plus-2', 'plus-4'] as const).map((id) => ({ id, label: HEAD_STARTS[id], apply: () => ({}) })),
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: demoOf(demo) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  coach: coachLine,
  scoreLines,
  feats: (final) => featsOf(final),
  layout: { flipForSeat1: true, multiStep: false, cellPx: 44, minViewPx: 328, ownSounds: true },
  // pebbles look the same in every piece style, so only the board is on offer
  comfort: { looks: BOARD_LOOKS.filter((look) => look.key === 'boardTheme') },
};

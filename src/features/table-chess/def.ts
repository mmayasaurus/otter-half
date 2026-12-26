// Everything the table shell needs to run Chess. The only file that knows about every other one.
import { BOARD_LOOKS } from '@/kits/table-board-kit';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { HEAD_STARTS, RULES_TEXT } from './content';
import { DEMOS } from './demos';
import { coach, featsOf, scoreLines } from './feats';
import { chessGame } from './rules';
import type { ChessEvent, ChessMove, ChessRules, ChessState } from './rules';
import { View } from './View';

export const def: TableGameDef<ChessState, ChessMove, ChessEvent, ChessRules> = {
  game: chessGame,
  ruleSpecs: [],
  presets: [{ id: 'classic', title: 'Classic', blurb: 'The whole game, no clock.', kind: 'classic', rules: {} }],
  // They change the starting position (rules.ts), not the rules.
  headStarts: HEAD_STARTS.map(({ id, label }) => ({ id, label, apply: () => ({}) })),
  rulesPages: RULES_TEXT.map((page, i) => ({ ...page, demo: DEMOS[i] })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines,
  feats: featsOf,
  coach,
  // minViewPx is 432 by the spec, but the shell's floating caption never settles just below it, and the board would keep
  // changing size (docs/requests/table-chess--caption-float-loop.md). With 0 the board gives way instead.
  layout: { flipForSeat1: false, cellPx: 44, minViewPx: 0, ownSounds: true },
  comfort: { looks: BOARD_LOOKS },
};

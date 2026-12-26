// The one file that knows about every other file of this game. Must stay a module constant.
import { BOARD_LOOKS } from '@/kits/table-board-kit';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { coachLine } from './coach';
import { PAGES, SCORE } from './content';
import { demos } from './demos';
import { PRESET_LIST, RULE_SPECS } from './presets';
import { featsOf, foursMade, game, ownerOf, type GomokuEvent, type GomokuMove, type GomokuRules, type GomokuState } from './rules';
import { View } from './View';

export const def: TableGameDef<GomokuState, GomokuMove, GomokuEvent, GomokuRules> = {
  game,
  ruleSpecs: RULE_SPECS,
  presets: PRESET_LIST,
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, ...(demo ? { demo: demos[demo] } : {}) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  coach: coachLine,
  scoreLines(s) {
    if (!s.over) return [];
    const n = s.log.length;
    // both lists are [dark, light]; the card wants them by seat
    const bySeat = ([dark, light]: [number, number]): [number, number] => (ownerOf(s, 1) === 0 ? [dark, light] : [light, dark]);
    return [
      { label: SCORE.stones, values: bySeat([Math.ceil(n / 2), Math.floor(n / 2)]) },
      { label: SCORE.fours, values: bySeat(foursMade(s)) },
    ];
  },
  feats: (final) => featsOf(final),
  layout: { flipForSeat1: false, multiStep: false, cellPx: 25, minViewPx: 380, ownSounds: true },
  comfort: { looks: BOARD_LOOKS },
};

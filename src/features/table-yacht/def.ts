// Everything the table shell needs to run this game. The only file that knows about every other one.
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { DiceSkinPicker, collectRolls, luckReport } from '@/kits/table-dice-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { HEAD_START, PAGES, PRESETS } from './content';
import { coachLine, featsOf, scoreLines } from './story';
import { demoOf } from './demos';
import { game } from './rules';
import type { YachtEvent, YachtMove, YachtRules, YachtState } from './rules';
import { View } from './View';

export const def: TableGameDef<YachtState, YachtMove, YachtEvent, YachtRules> = {
  game,
  // One card for now. The engine already plays Lower Deck and Duet; a preset for them needs its own screen work, and a
  // rule spec for `card` and `play`, because the shell passes on only rules that have one.
  ruleSpecs: [],
  presets: [{ id: 'classic', kind: 'classic', ...PRESETS.classic, rules: {} }],
  // setup() reads the Head Start itself; the rules stay the same
  headStarts: [{ id: 'plus-20', label: HEAD_START, apply: () => ({}) }],
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: demoOf(demo) })),
  View,
  scoreLines,
  luck: (turns, _final, names) => luckReport(collectRolls(turns), { lines: ['mean', 'best', 'hot'], names }),
  feats: (final) => featsOf(final),
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  coach: coachLine,
  layout: {
    multiStep: true, primaryLabel: 'Score it', cellPx: 52, minViewPx: 436, ownSounds: true, hideWhoStarts: true, bothStatus: 'Your go. {name} can play too.',
  },
  comfort: { extra: DiceSkinPicker },
};

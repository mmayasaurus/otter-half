// Everything the table shell needs to run this game. The only file that knows about every other one.
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { DiceSkinPicker } from '@/kits/table-dice-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { COACH, HEAD_START, PAGES, PRESETS, TARGET, fmt } from './content';
import { demoOf } from './demos';
import { CLASSIC, featsOf, game, luckOf, scoreLines } from './rules';
import type { TenEvent, TenMove, TenRules, TenState } from './rules';
import { View } from './View';

export const def: TableGameDef<TenState, TenMove, TenEvent, TenRules> = {
  game,
  // the shell passes on only what has a spec, so `target` needs one for the presets to differ; `setup` fills in the rest
  ruleSpecs: [
    { key: 'target', kind: 'choice', label: TARGET.label, help: TARGET.help, default: CLASSIC.target, options: TARGET.values.map((value) => ({ value, label: fmt(value) })) },
  ],
  presets: [
    { id: 'classic', kind: 'classic', ...PRESETS.classic, rules: {} },
    { id: 'quick', kind: 'quick', ...PRESETS.quick, rules: { target: 2500 } },
  ],
  // setup() reads the Head Start itself; the rules stay the same
  headStarts: [{ id: 'plus500', label: HEAD_START, apply: () => ({}) }],
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: demoOf(demo) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  coach: (view, me) => (view.phase === 'pick' && view.turn === me ? COACH : null),
  scoreLines,
  luck: (_turns, final) => luckOf(final),
  feats: featsOf,
  layout: { multiStep: true, cellPx: 46, primaryLabel: 'Bank', minViewPx: 300, ownSounds: true },
  comfort: { extra: DiceSkinPicker },
};

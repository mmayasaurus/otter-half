// Everything the table shell needs to run this game. The only file that knows about every other one.
import { createElement } from 'react';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import type { RulePreset, RuleSpec, Seat } from '@/kits/table-core-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { COACH, HEAD_START_LABEL, PAGES, PRESETS, RULES } from './content';
import { Demo } from './Demos';
import { CLASSIC, HEAD_START_ID, featsOf, fitsAt, game, luck, scoreLines } from './rules';
import type { DominoEvent, DominoMove, DominoRules, DominoState } from './rules';
import { isDouble, pipsOf } from './tiles';
import { View } from './View';

const HEAVY = 9;

/** One quiet hint for whoever hesitates. It reads the masked view only. */
export function coach(view: DominoState, me: Seat): string | null {
  if (view.phase !== 'play' || view.turn !== me) return null;
  const fitting = view.hands[me].filter((id) => fitsAt(view, id) !== '');
  if (fitting.length === 0) return null;
  if (fitting.some(isDouble)) return COACH.doubles;
  return view.hands[me].some((id) => pipsOf(id) >= HEAVY) ? COACH.heavy : COACH.variety;
}

const choices = <T extends string | number>(first: readonly T[], names: Readonly<Record<T, string>>): { value: T; label: string }[] =>
  first.map((value) => ({ value, label: names[value] }));

export const ruleSpecs: RuleSpec<DominoRules>[] = [
  { key: 'target', kind: 'choice', label: RULES.target.label, help: RULES.target.help, default: 100, options: choices([100, 1, 50, 150], RULES.target.options) },
  { key: 'variant', kind: 'choice', label: RULES.variant.label, help: RULES.variant.help, default: 'draw', options: choices(['draw', 'block'], RULES.variant.options) },
  { key: 'blocked', kind: 'choice', label: RULES.blocked.label, help: RULES.blocked.help, default: 'difference', options: choices(['difference', 'total'], RULES.blocked.options) },
  { key: 'opening', kind: 'choice', label: RULES.opening.label, help: RULES.opening.help, default: 'double', options: choices(['double', 'seat'], RULES.opening.options) },
];
export const presets: RulePreset<DominoRules>[] = [
  { id: 'classic', kind: 'classic', rules: CLASSIC, ...PRESETS.classic },
  { id: 'quick', kind: 'quick', rules: { ...CLASSIC, target: 50 }, ...PRESETS.quick },
  { id: 'single', kind: 'quick', rules: { ...CLASSIC, target: 1 }, ...PRESETS.single },
  { id: 'block', kind: 'twist', rules: { ...CLASSIC, variant: 'block', target: 50 }, ...PRESETS.block },
];

export const def: TableGameDef<DominoState, DominoMove, DominoEvent, DominoRules> = {
  game,
  ruleSpecs,
  presets,
  headStarts: [{ id: HEAD_START_ID, label: HEAD_START_LABEL, apply: () => ({}) }], // `setup` reads the Head Start itself
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: () => createElement(Demo, { id: demo }) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines,
  luck,
  feats: featsOf,
  coach,
  layout: { cellPx: 46, minViewPx: 400, ownSounds: true },
};

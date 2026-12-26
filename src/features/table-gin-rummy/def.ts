// Everything the table shell needs to run this game. The only file that knows about every other one.
import { createElement } from 'react';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { CARD_BACKS, CARD_OPTIONS } from '@/kits/table-cards-kit';
import type { Seat } from '@/kits/table-core-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { COACH, PRESET_TEXT, PRIMARY_LABEL, RULES_PAGES, RULE_TEXT } from './content';
import { Demo } from './demos';
import { CLASSIC, game, type GinEvent, type GinMove, type GinRules, type GinState } from './rules';
import { featsOf, luckOf, scoreLinesOf } from './summary';
import { View } from './View';

/** One quiet line for whoever hesitates; never which card to choose. */
export function coach(view: GinState, _me: Seat): string | null {
  if (view.phase === 'offer' || view.phase === 'over') return null;
  return COACH[(view.no * 2 + (view.phase === 'shed' ? 1 : 0)) % COACH.length] ?? null;
}

const numbers = (values: readonly number[]): { value: number; label: string }[] => values.map((value) => ({ value, label: String(value) }));

export const def: TableGameDef<GinState, GinMove, GinEvent, GinRules> = {
  game,
  ruleSpecs: [
    {
      key: 'target', kind: 'choice', label: RULE_TEXT.target.label, help: RULE_TEXT.target.help, default: CLASSIC.target,
      options: [{ value: 1, label: RULE_TEXT.target.oneHand }, ...numbers([50, 100, 150])],
    },
    { key: 'ginBonus', kind: 'choice', ...RULE_TEXT.ginBonus, default: CLASSIC.ginBonus, options: numbers([20, 25]) },
    { key: 'undercut', kind: 'choice', ...RULE_TEXT.undercut, default: CLASSIC.undercut, options: numbers([10, 20, 25]) },
    {
      key: 'upcard', kind: 'choice', label: RULE_TEXT.upcard.label, help: RULE_TEXT.upcard.help, default: CLASSIC.upcard,
      options: [{ value: 'offer', label: RULE_TEXT.upcard.offer }, { value: 'open', label: RULE_TEXT.upcard.open }],
    },
  ],
  presets: [
    { id: 'classic', kind: 'classic', rules: {}, ...PRESET_TEXT.classic },
    { id: 'quick', kind: 'quick', rules: { target: 50 }, ...PRESET_TEXT.quick },
    { id: 'one-hand', kind: 'quick', rules: { target: 1, upcard: 'open' }, ...PRESET_TEXT.oneHand },
  ],
  headStarts: [{ id: 'plus-20', label: PRESET_TEXT.headStart, apply: () => ({}) }], // `setup` reads the Head Start itself
  rulesPages: RULES_PAGES.map(({ title, body, demo }) => ({ title, body, demo: () => createElement(Demo, { id: demo }) })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines: (final) => scoreLinesOf(final),
  luck: (_turns, final, names) => luckOf(final, names),
  feats: (final) => featsOf(final),
  coach,
  layout: { multiStep: true, minViewPx: 425, primaryLabel: PRIMARY_LABEL, ownSounds: true },
  comfort: { cards: CARD_OPTIONS, looks: [{ key: 'cardBack', label: 'Card backs', options: CARD_BACKS.map(({ id, name }) => ({ id, label: name })) }] },
};

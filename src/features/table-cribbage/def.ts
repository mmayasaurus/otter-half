// Everything the table shell needs to run this game. The only file that knows about every other one.
import { createElement } from 'react';
import { BOT_LEVELS, TIDE_LINES, connectBot, levelCard } from '@/kits/table-bot-kit';
import { CARD_BACKS, CARD_OPTIONS, PlayingCard, cardId } from '@/kits/table-cards-kit';
import type { TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { coach } from './coach';
import { DISCARD, HEAD_START_LABEL, PAGES, PRESETS, PRIMARY, RULE_TEXT, TABLE } from './content';
import { demos } from './demos';
import { feats, luck, scoreLines } from './recap';
import { CLASSIC, HEAD_START_ID, fits, game, type CribEvent, type CribMove, type CribRules, type CribState } from './rules';
import { View } from './View';

export const def: TableGameDef<CribState, CribMove, CribEvent, CribRules> = {
  game,
  ruleSpecs: [
    {
      key: 'target', kind: 'choice', label: RULE_TEXT.target.label, help: RULE_TEXT.target.help, default: CLASSIC.target,
      options: [{ value: 121, label: RULE_TEXT.target.long }, { value: 61, label: RULE_TEXT.target.short }],
    },
    { key: 'countIt', kind: 'toggle', label: RULE_TEXT.countIt.label, help: RULE_TEXT.countIt.help, default: CLASSIC.countIt },
  ],
  presets: [
    { id: 'classic', kind: 'classic', rules: {}, ...PRESETS.classic },
    { id: 'quick', kind: 'quick', rules: { target: 61 }, ...PRESETS.quick },
    { id: 'count-it', kind: 'twist', rules: { countIt: true }, ...PRESETS.countIt },
  ],
  defaultPresetId: 'quick',
  headStarts: [{ id: HEAD_START_ID, label: HEAD_START_LABEL, apply: () => ({}) }], // `setup` reads the Head Start itself
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, demo: demos[demo] })),
  View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines: (final) => scoreLines(final),
  luck,
  feats,
  coach,
  layout: {
    multiStep: false, cellPx: 48, minViewPx: 328, ownSounds: true, bothStatus: DISCARD.both,
    primaryLabel: (view: CribState, me) => (view.phase === 'play' && view.turn === me && !view.hand[me].some((c) => fits(view, c)) ? TABLE.sayGo : PRIMARY),
  },
  comfort: {
    cards: CARD_OPTIONS,
    looks: [{
      key: 'cardBack', label: TABLE.backs,
      options: CARD_BACKS.map(({ id, name }) => ({ id, label: name, swatch: () => createElement(PlayingCard, { id: cardId('spades', 1), faceDown: true, size: 30, back: id }) })),
    }],
  },
};

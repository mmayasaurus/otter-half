// The one file that knows about every other file of this game. Must stay a module constant.
import { createElement } from 'react';
import { BOT_LEVELS, TIDE_LINES, levelCard } from '@/kits/table-bot-kit';
import { CARD_BACKS, CARD_OPTIONS, PlayingCard, cardId } from '@/kits/table-cards-kit';
import type { ComfortLook, TableGameDef } from '@/kits/table-shell-kit';
import { botSpec } from './bot';
import { connectTide } from './connect';
import { LENGTH_CHOICE, PAGES, PRESETS, TEXT } from './content';
import { demos } from './demos';
import { coach } from './lines';
import { featsOf, luckOf, scoreLines } from './report';
import { CLASSIC, game, type CrazyEvent, type CrazyMove, type CrazyRules, type CrazyState } from './rules';
import { View } from './View';

const BACKS: ComfortLook = {
  key: 'cardBack', label: 'Card backs',
  options: CARD_BACKS.map(({ id, name }) => ({ id, label: name, swatch: () => createElement(PlayingCard, { id: cardId('spades', 1), faceDown: true, size: 30, back: id }) })),
};

export const def: TableGameDef<CrazyState, CrazyMove, CrazyEvent, CrazyRules> = {
  game,
  ruleSpecs: [LENGTH_CHOICE],
  presets: [
    { id: 'classic', kind: 'classic', rules: CLASSIC, ...PRESETS.classic },
    { id: 'quick', kind: 'quick', rules: { length: 'single' }, ...PRESETS.quick },
  ],
  rulesPages: PAGES.map(({ title, body, demo }) => ({ title, body, ...(demo ? { demo: demos[demo] } : {}) })),
  View,
  bot: {
    connect: connectTide,
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  scoreLines,
  luck: (_turns, final, names) => luckOf(final, names),
  feats: (final) => featsOf(final),
  coach,
  layout: { multiStep: false, primaryLabel: TEXT.play, minViewPx: 428, ownSounds: true },
  comfort: { cards: CARD_OPTIONS, looks: [BACKS] },
};

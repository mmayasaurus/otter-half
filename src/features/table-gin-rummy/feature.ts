import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-gin-rummy',
  title: 'Gin Rummy',
  tagline: 'Draw, discard, and know when to knock.',
  icon: '🃏',
  load: () => import('./App'),
  keywords: ['cards', 'gin', 'rummy', 'knock', 'melds', 'deck'],
  order: 40,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'cards',
  models: ['versus', 'async-turns'],
  minutes: [5, 30],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['classic', 'cards', 'hidden'],
  description:
    'Ten cards each, one drawn, one let go, and a hand that slowly turns from rubble into neat little families. Then somebody raps on the driftwood and both hands go face up. Melds sort themselves, and every point is written out.',
});

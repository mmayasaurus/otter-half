import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-liars-dice',
  title: "Liar's Dice",
  tagline: 'Five hidden dice each, rising bids, and a very straight face.',
  icon: '🎲',
  load: () => import('./App'),
  keywords: ['dice', 'bluff', 'bid', 'cup', 'fib', 'guess'],
  order: 60,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'dice',
  models: ['versus', 'async-turns'],
  minutes: [5, 10],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['classic', 'bluff', 'quick'],
  description:
    'You each shake a cup and peek at your own dice. Then you take turns saying what is on the whole table, a little higher every time, until somebody lifts the cups. Best on the sofa, just as cheeky one bid at a time across the day.',
});

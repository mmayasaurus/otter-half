import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-cribbage',
  title: 'Cribbage',
  tagline: 'Fifteen-two and a race of pegs.',
  icon: '🪝',
  load: () => import('./App'),
  keywords: ['cards', 'peg', 'crib', 'fifteen', 'count'],
  order: 60,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'cards',
  models: ['versus', 'async-turns'],
  minutes: [8, 30],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['classic', 'cards', 'strategy'],
  description:
    'Six cards each, two into the crib, and a race of pegs around the bay. Lay cards up to 31, spot your fifteens, runs and pairs, and let the otter check your counting. Good for one long evening or a slow week.',
});

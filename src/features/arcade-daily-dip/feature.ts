import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'arcade-daily-dip',
  title: 'The Daily Dip',
  tagline: 'One little challenge a day, opened together',
  icon: '🌊',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  order: 1,
  needsPartner: false,
  keywords: ['daily', 'challenge', 'arcade', 'records', 'rope', 'games'],
  shelf: 'arcade',
  models: ['coop', 'shared-state'],
  minutes: [1, 5],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['daily', 'sealed-reveal', 'pair-score'],
  description:
    'The same tide pool for both of you, one dip each. Your scores slip under clam shells and open side by side as one pair score. The arcade’s records, rope and open challenges live here too.',
});

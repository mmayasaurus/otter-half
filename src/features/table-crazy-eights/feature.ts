import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-crazy-eights',
  title: 'Crazy Eights',
  tagline: 'Match the suit or the number. Eights are wild.',
  icon: '🃏',
  load: () => import('./App'),
  keywords: ['cards', 'eights', 'suit', 'match', 'shedding'],
  order: 122,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'cards',
  models: ['versus', 'async-turns'],
  minutes: [5, 20],
  soloPlay: 'stand-in',
  offlineSolo: true,
});

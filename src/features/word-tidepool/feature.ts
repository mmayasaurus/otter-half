import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-tidepool',
  title: 'Tidepool',
  tagline: 'Trace words in a pool of letters: race, echo or clear it together',
  icon: '🌊',
  load: () => import('./App'),
  keywords: ['word hunt', 'letters', 'trace', 'race', 'co-op'],
  needsPartner: false,
  models: ['versus', 'coop', 'async-turns', 'realtime', 'shared-state'],
  minutes: [2, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['words', 'timed', 'ghost'],
  description: 'Letters in a rock pool, two minutes on the clock. Race each other live or against a ghost, cancel out the words you share, or make them count double. Or drop the clock and empty one pool together.',
});

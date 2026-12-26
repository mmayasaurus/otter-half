import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-flotsam',
  title: 'Flotsam',
  tagline: 'Seven letters wash ashore. Ninety seconds to comb them.',
  icon: '🪣',
  load: () => import('./App'),
  keywords: ['anagram', 'letters', 'rack', 'race', 'ghost', 'untangle'],
  needsPartner: false,
  shelf: 'word',
  models: ['versus', 'async-turns', 'realtime'],
  minutes: [2, 8],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['words', 'timed', 'ghost'],
  description: 'Seven loose letters and ninety seconds to make words of them, with one whole seven-letter word hiding in every pile. Race live or against a ghost, untangle ten knots, or comb the beach on your own until three catches get away.',
});

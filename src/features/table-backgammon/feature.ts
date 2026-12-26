import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-backgammon',
  title: 'Backgammon',
  tagline: 'Race home, bump, and blame the dice.',
  icon: '🎲',
  load: () => import('./App'),
  keywords: ['dice', 'race', 'checkers', 'points', 'board', 'hyper'],
  order: 50,
  needsPartner: false,
  shelf: 'board',
  models: ['versus', 'async-turns', 'realtime'],
  minutes: [10, 25],
  soloPlay: 'full',
  offlineSolo: true,
});

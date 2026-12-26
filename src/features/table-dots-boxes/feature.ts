import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-dots-boxes',
  title: 'Dots and Boxes',
  tagline: 'Draw a line, close a tide pool, go again.',
  icon: '🐚',
  load: () => import('./App'),
  keywords: ['dots', 'boxes', 'lines', 'pencil', 'pools'],
  order: 40,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'board',
  models: ['versus', 'async-turns', 'realtime'],
  minutes: [5, 10],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['classic', 'strategy'],
  description:
    'The tide has left a grid of pebbles on the sand. Take turns drawing one line; close the fourth side and the pool is yours, paw print and all, and you go again. Polite for the first half, a landslide after that.',
});

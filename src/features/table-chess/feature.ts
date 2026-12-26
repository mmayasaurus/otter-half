// Manifest of Chess, one game of the Driftwood Table.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-chess',
  title: 'Chess',
  tagline: 'A long letter, one move at a time.',
  icon: '♟️',
  load: () => import('./App'),
  keywords: ['chess', 'board', 'correspondence', 'strategy', 'king', 'queen', 'postcard', 'classic'],
  shelf: 'board',
  minutes: [20, 60],
  soloPlay: 'stand-in',
  offlineSolo: true,
  needsPartner: false,
  models: ['versus', 'async-turns', 'realtime'],
});

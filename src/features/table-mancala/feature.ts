import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-mancala',
  title: 'Mancala',
  tagline: 'Sow pebbles. Last one home goes again.',
  icon: '🫘',
  load: () => import('./App'),
  keywords: ['mancala', 'pebbles', 'sow', 'stones', 'board'],
  order: 40,
  needsPartner: false,
  shelf: 'board',
  models: ['versus', 'async-turns', 'realtime'],
  minutes: [5, 10],
  soloPlay: 'stand-in',
  offlineSolo: true,
  description:
    'Pick up a house of pebbles and sow them round the board, one by one. End in your own store and you go again; end in an empty house and you scoop whatever lies opposite.',
});

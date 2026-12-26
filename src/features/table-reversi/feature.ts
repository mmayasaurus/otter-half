import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-reversi',
  title: 'Reversi',
  tagline: "Trap a line, turn a line. Nothing's settled till the last pebble.",
  icon: '🌗',
  load: () => import('./App'),
  keywords: ['reversi', 'flip', 'pebbles', 'discs', 'board', 'strategy'],
  order: 30,
  needsPartner: false,
  shelf: 'board',
  models: ['versus', 'async-turns', 'realtime'],
  minutes: [10, 20],
  soloPlay: 'full',
  offlineSolo: true,
});

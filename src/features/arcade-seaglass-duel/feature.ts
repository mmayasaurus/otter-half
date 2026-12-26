import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'arcade-seaglass-duel',
  title: 'Tug of Tides',
  tagline: 'Three colours each, one board, pass it on',
  description:
    'One tide pool of sea glass, passed between two phones. Three colours pay you, three pay your partner, whoever lines them up. Two swaps, then pass it on. Or dip the same starting tide in secret and open your scores together.',
  icon: '🌊',
  load: () => import('./App'),
  keywords: ['swap', 'match', 'sea glass', 'versus', 'turns'],
  shelf: 'puzzle',
  models: ['versus', 'async-turns'],
  minutes: [1, 4],
  soloPlay: 'stand-in',
  offlineSolo: true,
  needsPartner: false,
});

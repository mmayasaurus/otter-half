import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-sea-battle',
  title: 'Sea Battle',
  tagline: 'Hide five boats. Lob three pebbles into the fog.',
  icon: '⛵',
  load: () => import('./App'),
  keywords: ['boats', 'ships', 'fleet', 'grid', 'hidden', 'guess', 'board'],
  order: 30,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'board',
  models: ['versus', 'async-turns'],
  minutes: [10, 15],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['classic', 'hidden', 'strategy'],
  description:
    'Two little coves and one bank of fog. Each of you anchors five boats, then you take turns lobbing three pebbles into the mist and listening: splash, splash, plonk. One visit is one whole go, even while the other one sleeps.',
});

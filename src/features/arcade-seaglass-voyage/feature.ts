import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'arcade-seaglass-voyage',
  title: 'Sea Glass Voyage',
  tagline: 'One long chart, sailed by the two of you',
  icon: '⛵',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  needsPartner: false,
  keywords: ['swap', 'match', 'three', 'glass', 'levels', 'campaign', 'map', 'islands', 'puzzle', 'tide'],
  shelf: 'puzzle',
  models: ['coop', 'async-turns', 'versus'],
  minutes: [2, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['swap-match', 'campaign', 'no-timer', 'async', 'relaxed'],
  description:
    'Swap sea glass, meet the goals, and open the next stretch of sea for you both. Each of you earns your own stars, and when a board has you stumped you can lend it out for three free moves.',
});

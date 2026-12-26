import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-expedition',
  title: 'Expeditions',
  tagline: 'One chart, two picks, one way up',
  icon: '🧭',
  load: () => import('./App'),
  status: 'ready',
  listed: false,
  needsPartner: false,
  featurable: false,
  shelf: 'adventure',
  models: ['coop', 'async-turns'],
  minutes: [3, 15],
  soloPlay: 'stand-in',
  offlineSolo: false,
  order: 41,
  keywords: ['expedition', 'map', 'chart', 'waymark', 'trader', 'barnaby', 'cache', 'route'],
  description: 'The trail map the two of you climb row by row. Pick a way in secret, see whether you thought the same, and leave each other notes further up.',
});

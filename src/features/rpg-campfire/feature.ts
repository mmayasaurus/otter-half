import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-campfire',
  title: 'Kettle Stops',
  tagline: 'A fire, two jobs and one good question',
  icon: '🫖',
  load: () => import('./App'),
  listed: false,
  order: 50,
  status: 'ready',
  needsPartner: false,
  shelf: 'adventure',
  models: ['async-turns', 'coop'],
  minutes: [1, 3],
  soloPlay: 'stand-in',
  keywords: ['camp', 'kettle', 'questions', 'campfire', 'evenings'],
});

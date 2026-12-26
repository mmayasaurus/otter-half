import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-fishing',
  title: 'Line Fishing',
  tagline: 'One thumb, one line',
  icon: '🎣',
  load: () => import('./App'),
  shelf: 'adventure',
  models: ['shared-state', 'coop'],
  minutes: [1, 10],
  soloPlay: 'full',
  offlineSolo: true,
  needsPartner: false,
  listed: true,
  order: 60,
  keywords: ['fish', 'fishing', 'line', 'rod', 'jetty', 'catch', 'book', 'bobber'],
  tags: ['cozy', 'one-thumb', 'offline'],
  description:
    'Sit at the end of a jetty, put a line in the water and see who is home. One thumb, no hurry, and one Catch Book that belongs to both of you.',
});

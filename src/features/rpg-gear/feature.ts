import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-gear',
  title: 'Kitbag',
  tagline: 'What you found, what it does',
  icon: '🎒',
  load: () => import('./App'),
  listed: false,
  order: 40,
  status: 'ready',
  needsPartner: false,
  shelf: 'adventure',
  models: ['shared-state', 'coop'],
  minutes: [1, 5],
  soloPlay: 'full',
  keywords: ['gear', 'loot', 'gift', 'workbench', 'craft', 'inventory'],
});

import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-hero',
  title: 'Tenders',
  tagline: 'Make your half of the pair',
  icon: '🪢',
  load: () => import('./App'),
  listed: false,
  needsPartner: false,
  shelf: 'adventure',
  models: ['shared-state', 'coop'],
  minutes: [1, 5],
  soloPlay: 'full',
  keywords: ['hero', 'character', 'skills', 'orders'],
});

import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-wardrobe',
  title: 'Looking Pool',
  tagline: 'Coat, looks and the long story of your otter',
  description: 'Try things on over still water, keep favourite outfits for one-tap changes, and read how your otter has grown. Your partner can stop by to admire, never to rearrange.',
  icon: '🪞',
  load: () => import('./App'),
  order: 60,
  shelf: 'care',
  models: ['shared-state'],
  minutes: [1, 5],
  soloPlay: 'full',
  offlineSolo: true,
  needsPartner: false,
  keywords: ['otter', 'dress up', 'outfit', 'wardrobe', 'clothes', 'hat', 'scarf', 'coat', 'name', 'pronouns', 'growth', 'stage', 'traits', 'keepstone', 'bib'],
});

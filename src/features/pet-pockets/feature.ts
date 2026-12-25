import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-pockets',
  title: 'Pockets and Chirps',
  tagline: 'Small things slipped to each other',
  description: 'Ten otter calls whose meanings only the two of you know, a pocket for notes, coupons and wrapped things, and a comfort jar of kind words for the moment one of you reaches in.',
  icon: '🎁',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['gift', 'note', 'coupon', 'chirp', 'call', 'comfort', 'jar', 'kind word', 'pocket'],
  order: 60,
  shelf: 'care',
  models: ['shared-state', 'realtime'],
  minutes: [1, 5],
  soloPlay: 'prepare',
  offlineSolo: true,
  needsPartner: false,
});

import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-voyages',
  title: 'Voyages',
  icon: '⛵',
  tagline: 'Send the otters off. Unpack what comes home.',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  order: 40,
  needsPartner: false,
  shelf: 'care',
  minutes: [1, 3],
  soloPlay: 'full',
  featurable: false,
  keywords: ['voyage', 'boat', 'trip', 'story', 'postcard', 'warmth', 'lookout'],
  tags: ['otters', 'stories', 'together', 'short'],
  description:
    'Spend a little Warmth and your otter paddles off for real hours, then comes home with a story, something it found and one small question. There is always room in the boat for two.',
});

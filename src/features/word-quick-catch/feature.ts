import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-quick-catch',
  title: 'Quick Catch',
  tagline: 'One letter, six categories, 75 seconds',
  icon: '🎣',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['categories', 'letter', 'quick', 'naming', 'secret answers'],
  needsPartner: false,
  shelf: 'word',
  models: ['versus', 'coop'],
  minutes: [2, 10],
  soloPlay: 'full',
  offlineSolo: true,
  description:
    'A letter washes up with six categories. Fill your net in secret whenever you have a minute, then open both side by side and judge each other: Accept, or Really? Score for thinking differently, or for thinking alike.',
});

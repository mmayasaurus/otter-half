import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-kelp-code',
  title: 'Kelp Code',
  tagline: 'Hide a word. Crack theirs.',
  icon: '🌿',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['word', 'guess', 'duel', 'secret'],
  needsPartner: false,
  shelf: 'word',
  models: ['versus', 'async-turns'],
  minutes: [3, 8],
  soloPlay: 'full',
  offlineSolo: true,
  description:
    'Each of you ties a secret word in kelp for the other to find. Crack it from letter marks in ten guesses, whenever you have a minute, then watch both boards open side by side.',
});

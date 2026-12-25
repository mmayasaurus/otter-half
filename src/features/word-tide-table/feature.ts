import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-tide-table',
  title: 'Tide Table',
  tagline: "Three tiny puzzles a day, sealed until you've both played",
  icon: '🌊',
  order: 10,
  needsPartner: false,
  load: () => import('./App'),
  widget: () => import('./Widget'),
  shelf: 'word',
  models: ['shared-state'],
  minutes: [3, 8],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['daily', 'words', 'cozy'],
  keywords: ['word', 'daily', 'code', 'guess', 'anagram', 'ladder', 'tide'],
  description:
    'Every day the tide leaves three small puzzles: crack a word, untangle a knot of letters, cross a stream one letter at a time. You both get the same three. Once you have both played, watch the two solves side by side and see what tide you made.',
});

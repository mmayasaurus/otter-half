import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-know-you',
  title: 'Know Your Otter',
  tagline: 'Guess each other, grow a reef',
  icon: '🪸',
  load: () => import('./App'),
  keywords: ['quiz', 'guess', 'know me', 'reef', 'questions'],
  order: 20,
  needsPartner: false,
  shelf: 'quiz',
  models: ['async-turns', 'realtime', 'shared-state'],
  minutes: [1, 6],
  soloPlay: 'prepare',
  description: 'Answer for you, guess for them, and grow a reef out of everything you find. Rounds can be sealed ahead and popped whenever your otter gets to them.',
});

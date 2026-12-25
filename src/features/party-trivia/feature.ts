import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-trivia',
  title: 'Trivia Tides',
  tagline: 'Duel, climb, or six a day',
  icon: '🧠',
  load: () => import('./App'),
  keywords: ['quiz', 'trivia', 'questions', 'daily six', 'duel', 'climb', 'general knowledge', 'barnacle'],
  needsPartner: false,
  shelf: 'quiz',
  models: ['async-turns', 'realtime', 'shared-state'],
  minutes: [1, 15],
  soloPlay: 'stand-in',
  description: 'Six fresh questions a day for the two of you, duels live or whenever, and a cliff to climb as one team with three ropes between you.',
});

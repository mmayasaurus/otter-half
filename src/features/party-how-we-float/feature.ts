// Manifest of How We Float: little quizzes that end in one card about the two of you.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-how-we-float',
  title: 'How We Float',
  tagline: 'Little quizzes about how you two tick',
  icon: '🛟',
  load: () => import('./App'),
  keywords: ['quiz', 'personality', 'us', 'questions', 'habits', 'warm fuzzies'],
  needsPartner: false,
  shelf: 'quiz',
  models: ['async-turns', 'realtime'],
  minutes: [3, 10],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['talk', 'cozy'],
  description: 'Answer a short quiz on your own. When both sides are sealed the bubble pops, and you get one card about the two of you: where you sit side by side, what you share and what is worth a chat. No scores and no types.',
});

// Manifest of the Sandbar: the home of every party game.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-sandbar',
  title: 'The Sandbar',
  tagline: 'Games, bubbles and keepsakes for two',
  icon: '🏖️',
  order: 1,
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['party', 'games', 'questions', 'draw', 'quiz'],
});

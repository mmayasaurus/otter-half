// Manifest of the Sandbar: the home of every party game.
import { link } from '@/core/nav';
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
  shelf: 'party',
  models: ['shared-state'],
  minutes: [1, 10],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['keepsakes', 'stories', 'party-games', 'cozy'],
  description:
    'The strip of sand where every party game starts: see what has been left for you, set the mood for tonight, and get into something small in one tap. Behind it are the shelf of things you two have made, stories to tell in person, and your stash of secret cards.',
  quickActions: [{ id: 'bottle', label: 'Write a secret card', icon: '🍾', link: link('party-sandbar', '/stash') }],
});

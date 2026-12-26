import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-yarn',
  title: 'Sea Yarn',
  tagline: 'A story, one line each.',
  icon: '🧶',
  load: () => import('./App'),
  shelf: 'creative',
  models: ['async-turns', 'realtime', 'shared-state'],
  minutes: [1, 20],
  soloPlay: 'prepare',
  tags: ['writing', 'story', 'turns', 'books'],
  keywords: ['write', 'story', 'yarn', 'tale', 'line', 'dice', 'book', 'fold'],
  description: 'Write a story together, one or two sentences at a time. You only see a sliver of what came before, two dice nudge every line, and somewhere in the middle there is a twist. When it is told, name it blind, then read it aloud from your own shelf.',
});

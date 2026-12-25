import { defineFeature } from '@/core/registry';
import { link } from '@/core/nav';

export default defineFeature({
  id: 'party-dare-share',
  title: 'Dare or Share',
  tagline: 'A share or a dare, with free passes',
  icon: '🎲',
  needsPartner: true,
  load: () => import('./App'),
  shelf: 'party',
  models: ['async-turns', 'same-room'],
  minutes: [1, 10],
  soloPlay: 'prepare',
  tags: ['questions', 'dares', 'talk', 'silly', 'quick'],
  keywords: ['dare', 'share', 'questions', 'truth', 'bottle', 'party'],
  description: 'Take turns. Pick a question to answer or a small thing to do, in one room or days apart. '
    + 'Passing is free and nobody sees it. Stop whenever you like.',
  quickActions: [{ id: 'quick', label: 'One quick card', icon: '🎲', link: link('party-dare-share', '/new/quick') }],
});

import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-deep-dive',
  title: 'Deep Dive',
  tagline: 'Go deeper only together. Always come up light.',
  icon: '🤿',
  load: () => import('./App'),
  keywords: ['questions', 'conversation', 'talk', 'cards', 'deck'],
  shelf: 'talk',
  models: ['async-turns', 'realtime'],
  minutes: [10, 35],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['sealed-reveal', 'conversation', 'cards'],
  description:
    'A short stack of conversation cards that starts in the shallows, goes only as deep as you both privately said you were up for, and always comes back up on something light. Type and seal, or just say it out loud.',
});

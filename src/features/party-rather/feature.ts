// Manifest of Rather Otter: dilemmas for two, plus Split Second.
import { defineFeature } from '@/core/registry';
import { link } from '@/core/nav';

export default defineFeature({
  id: 'party-rather',
  title: 'Rather Otter',
  tagline: 'Pick one. Guess theirs.',
  icon: '🫧',
  load: () => import('./App'),
  keywords: ['would you rather', 'dilemma', 'this or that', 'questions', 'guess', 'split second', 'party'],
  order: 12,
  shelf: 'party',
  models: ['async-turns', 'realtime'],
  minutes: [1, 10],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['talk', 'quick', 'silly', 'cozy'],
  description: 'Two options, equally tempting or equally awful. Pick one, guess what your partner picks, then pop both answers together. Or race through 20 quick pairs in a minute.',
  quickActions: [{ id: 'deal', label: 'Deal seven dilemmas', icon: '🫧', link: link('party-rather', '/new') }],
});

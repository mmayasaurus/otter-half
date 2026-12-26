// Manifest of Otter Confessions: Which Otter? and Never Have I Otter.
import { defineFeature } from '@/core/registry';
import { link } from '@/core/nav';

export default defineFeature({
  id: 'party-confessions',
  title: 'Otter Confessions',
  tagline: 'Which of you would? Which of you has?',
  icon: '🤫',
  load: () => import('./App'),
  keywords: ['most likely to', 'never have i ever', 'who would', 'confessions', 'titles', 'stories', 'party', 'questions'],
  order: 14,
  shelf: 'party',
  models: ['async-turns', 'realtime'],
  minutes: [1, 10],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['talk', 'quick', 'silly'],
  description: 'Which of you would bow to a magpie? Point at the same otter and that otter earns a title. Or own up to small daft things, guess about each other, and swap the stories behind them.',
  quickActions: [{ id: 'which', label: 'Deal Which Otter?', icon: '🎖️', link: link('party-confessions', '/new?deck=which') }],
});

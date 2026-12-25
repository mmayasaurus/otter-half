import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-doodle',
  title: 'Doodle Drift',
  tagline: 'Draw it badly. Guess it anyway.',
  icon: '🖍️',
  load: () => import('./App'),
  shelf: 'party',
  models: ['coop', 'async-turns', 'realtime'],
  minutes: [1, 10],
  soloPlay: 'prepare',
  tags: ['drawing', 'guessing', 'words', 'live'],
  keywords: ['draw', 'doodle', 'sketch', 'guess', 'picture', 'pencil'],
  description: 'Pick a secret word, draw it in 75 seconds and let it float. Your partner watches the ink appear and has three guesses. One shared run, a growing gallery, and live sets when you are both here.',
  quickActions: [{ id: 'draw', label: 'Draw a doodle', icon: '🖍️', link: '/f/party-doodle/draw' }],
});

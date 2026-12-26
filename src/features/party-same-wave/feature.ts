// Manifest of Same Wave: Buoy (one clue, one marker) and Echo (three words each).
import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-same-wave',
  title: 'Same Wave',
  tagline: 'One clue. How close can you land?',
  icon: '🌊',
  load: () => import('./App'),
  keywords: ['clue', 'guess', 'spectrum', 'buoy', 'echo', 'word association', 'same thought', 'co-op', 'party'],
  order: 14,
  shelf: 'party',
  models: ['async-turns', 'realtime'],
  minutes: [1, 10],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['co-op', 'words', 'quick', 'talk'],
  description: 'A buoy hides between two ideas. One of you sees it and gives a clue, the other puts a flag where it points. Or both write three words for the same seed and count the echoes. You always play as one team.',
  quickActions: [{ id: 'run', label: 'Start a run of clues', icon: '🌊', link: link('party-same-wave', '/new') }],
});

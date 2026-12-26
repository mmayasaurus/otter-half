import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-stepping-stones',
  title: 'Stepping Stones',
  tagline: 'One letter at a time, all the way across',
  icon: '🪨',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['word', 'ladder', 'relay', 'co-op'],
  needsPartner: false,
  shelf: 'word',
  models: ['coop', 'versus', 'async-turns', 'shared-state'],
  minutes: [2, 6],
  soloPlay: 'full',
  showsConnection: true,
  offlineSolo: true,
  description:
    'Cross a stream from one word to another by changing a single letter at a time. Lay stones in turns, race the same crossing in secret, meet in the middle, or write a crossing for each other.',
});

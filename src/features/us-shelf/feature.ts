import { defineFeature } from '@/core/registry';
import { useTodayItem } from './today';

export default defineFeature({
  id: 'us-shelf',
  title: 'The Shelf',
  tagline: 'What are we watching?',
  icon: '🎬',
  load: () => import('./App'),
  todayItem: useTodayItem,
  order: 75,
  needsPartner: false,
  shelf: 'plan',
  models: ['shared-state'],
  minutes: [1, 5],
  soloPlay: 'prepare',
  offlineSolo: true,
  showsConnection: true,
  keywords: ['watch', 'read', 'film', 'book', 'queue', 'tonight', 'series', 'podcast', 'album', 'game', 'review'],
  tags: ['shared', 'everyday', 'offline', 'planning'],
  description:
    'A driftwood shelf for everything the two of you want to watch, read, hear and play. Swipe in private on the evening and only what you both fancy comes back; afterwards you each hold up one to five otters, sealed, and open them together.',
  featurable: false,
  quickActions: [
    { id: 'tonight', label: 'Tonight?', icon: '🎬', link: '/f/us-shelf/tonight' },
    { id: 'add', label: 'Put something up', icon: '➕', link: '/f/us-shelf/new' },
  ],
});

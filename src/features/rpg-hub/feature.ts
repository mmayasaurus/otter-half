import { defineFeature } from '@/core/registry';
import { useTodayItem } from './today';

export default defineFeature({
  id: 'rpg-hub',
  title: 'The Gentle Latitudes',
  tagline: 'One long adventure, in three-minute pieces',
  icon: '🧭',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  settings: () => import('./SettingsBlock'),
  todayItem: useTodayItem,
  order: 10,
  shelf: 'adventure',
  models: ['shared-state', 'coop'],
  minutes: [2, 15],
  soloPlay: 'stand-in',
  offlineSolo: false,
  keywords: ['adventure', 'story', 'map', 'islands', 'tender', 'role-playing', 'campaign'],
  tags: ['co-op', 'story', 'async', 'long-term'],
  description:
    'Ten small islands are drifting apart, politely. The two of you tie them back together, one three-minute stop at a time. Play side by side or whenever you have a moment: a friendly rope-end called Fray holds the other end meanwhile.',
});

import { defineFeature } from '@/core/registry';
import { useTodayItem } from './today';

export default defineFeature({
  id: 'us-tide-question',
  title: 'Tide Question',
  tagline: 'One question a day, opened together',
  icon: '🐚',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['question', 'daily', 'answer', 'talk', 'clamshell', 'conversation', 'together'],
  order: 30,
  needsPartner: false,
  shelf: 'talk',
  models: ['async-turns'],
  minutes: [1, 10],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['daily', 'conversation', 'cozy'],
  description: 'A question washes up once a day. You each answer in your own time, tuck it into a clamshell, and the two open together. Nothing expires and nobody is keeping score.',
  todayItem: useTodayItem,
  quickActions: [{ id: 'ask', label: "Today's question", icon: '🐚', link: '/f/us-tide-question' }],
});

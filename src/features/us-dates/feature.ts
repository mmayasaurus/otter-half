import { defineFeature } from '@/core/registry';
import { link } from '@/core/nav';

export default defineFeature({
  id: 'us-dates',
  title: 'Dates',
  tagline: 'Swipe, shake the jar, stamp the passport',
  icon: '🎟️',
  load: () => import('./App'),
  order: 60,
  keywords: ['date', 'ideas', 'jar', 'passport', 'firsts'],
  needsPartner: false,
  showsConnection: true,
  shelf: 'plan',
  models: ['shared-state', 'async-turns'],
  minutes: [2, 10],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['date-night'],
  description: 'Swipe date ideas in secret, keep the ones you both want, let the jar settle a tie and stamp the good ones in your passport.',
  quickActions: [{ id: 'jar', label: 'Shake the jar', icon: '🫙', link: link('us-dates', '/jar') }],
});

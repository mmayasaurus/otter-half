// Manifest of Fair Pick.
import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';
import { useTodayItem } from './today';

export default defineFeature({
  id: 'us-picks',
  title: 'Fair Pick',
  tagline: 'Dinner, films, Saturdays: decided',
  description: 'Settle small decisions without the "I don\'t mind, you choose". Swipe in private until you both say yes, strike out what you can\'t face, or let the tide decide.',
  icon: '⚖️',
  order: 45,
  needsPartner: false,
  load: () => import('./App'),
  keywords: ['decide', 'choose', 'dinner', 'coin', 'wheel', 'random', 'vote'],
  shelf: 'plan',
  models: ['async-turns', 'shared-state', 'same-room'],
  minutes: [1, 5],
  soloPlay: 'prepare',
  offlineSolo: true,
  featurable: false,
  quickActions: [
    { id: 'dinner', label: "What's for dinner?", icon: '🍽️', link: link('us-picks', '/new/deck/food') },
    { id: 'coin', label: 'Flip a coin', icon: '🪙', link: link('us-picks', '/new/mode/tide') },
  ],
  todayItem: useTodayItem,
});

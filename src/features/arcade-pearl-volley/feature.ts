import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'arcade-pearl-volley',
  title: 'Pearl Volley',
  tagline: 'Bat a pearl through curving currents',
  icon: '🏓',
  load: () => import('./App'),
  needsPartner: false,
  keywords: ['paddle', 'pearl', 'currents', 'duel', 'rally', 'same phone', 'sofa', 'versus', 'ball', 'reflex'],
  shelf: 'arcade',
  models: ['versus', 'coop', 'realtime', 'same-room'],
  minutes: [2, 5],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['action', 'live-duel', 'quick'],
  description:
    'Two otters at either end of a tide pool, one pearl, and water that bends its path. Lay the phone flat between you, play on two phones, or keep one long rally going together. Pebble the pool otter is always up for a match.',
  quickActions: [
    { id: 'sofa', label: 'Same phone', icon: '🏓', link: link('arcade-pearl-volley', '/sofa') },
    { id: 'live', label: 'Two phones', icon: '🌊', link: link('arcade-pearl-volley', '/live') },
  ],
});

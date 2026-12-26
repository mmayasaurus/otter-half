import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'arcade-splash-duels',
  title: 'Splash Duels',
  tagline: 'Five tiny duels in three minutes',
  icon: '💦',
  load: () => import('./App'),
  needsPartner: false,
  keywords: ['micro', 'duel', 'reaction', 'reflex', 'rhythm', 'maths', 'typing', 'quick', 'versus', 'party'],
  shelf: 'arcade',
  models: ['versus', 'realtime'],
  minutes: [1, 5],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['action', 'live-duel', 'quick'],
  description:
    'Spot the leaping fish, keep the beat on the rope, count shells in a blink. Five tiny splashes on two phones make a series, three make a gauntlet to send sealed, and Pebble the pool otter is always up for practice.',
  quickActions: [
    { id: 'gauntlet', label: 'Splash gauntlet', icon: '💦', link: link('arcade-splash-duels', '/gauntlet') },
    { id: 'live', label: 'Best of five', icon: '🐟', link: link('arcade-splash-duels', '/live') },
  ],
});

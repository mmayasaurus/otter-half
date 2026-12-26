// Manifest of Urchin Hunt.
import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';

const ID = 'arcade-urchin-hunt';

export default defineFeature({
  id: ID,
  title: 'Urchin Hunt',
  tagline: 'Tiptoe through a tide pool of sleepy urchins',
  icon: '🌊',
  load: () => import('./App'),
  needsPartner: false,
  keywords: ['urchin', 'sweeper', 'numbers', 'logic', 'puzzle', 'tide pool', 'hunt', 'kelp'],
  shelf: 'puzzle',
  models: ['coop', 'realtime', 'async-turns', 'versus'],
  minutes: [2, 15],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['puzzle', 'logic', 'co-op', 'async', 'no-guessing'],
  description:
    'Numbers on the pool floor say how many urchins nap next door. Open one pool together, now or hours apart; take tiny turns to find them first in The Hunt; or dip alone. No pool ever needs a guess.',
  quickActions: [
    { id: 'pools', label: 'Shared pools', icon: '🌊', link: link(ID, '/pools') },
    { id: 'hunt', label: 'The Hunt', icon: '🪣', link: link(ID, '/hunt') },
    { id: 'quick', label: 'Quick Dip', icon: '⏱️', link: link(ID, '/run') },
  ],
});

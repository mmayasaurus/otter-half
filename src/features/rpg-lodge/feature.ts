import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-lodge',
  title: 'The Ropewalk',
  tagline: 'Home, with a workbench',
  icon: '🪢',
  load: () => import('./App'),
  status: 'ready',
  listed: false,
  needsPartner: false,
  shelf: 'adventure',
  models: ['shared-state', 'coop'],
  minutes: [1, 5],
  soloPlay: 'full',
  offlineSolo: false,
  order: 40,
  keywords: ['ropewalk', 'lodge', 'errand', 'station', 'workbench', 'lodger', 'marigold'],
  description:
    'The rope shed the two of you build up bay by bay. Put in what came loose on your travels, send a hero on an errand, wave the other one off, and see who moves in.',
});

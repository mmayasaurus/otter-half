import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-quests',
  title: 'The Slate',
  tagline: 'Odd Jobs and flags up',
  icon: '🪧',
  load: () => import('./App'),
  status: 'ready',
  listed: false,
  needsPartner: false,
  shelf: 'adventure',
  models: ['shared-state', 'coop'],
  minutes: [1, 10],
  soloPlay: 'full',
  offlineSolo: false,
  order: 50,
  keywords: ['slate', 'odd jobs', 'errand', 'favor', 'flag', 'chalk', 'marigold'],
  description:
    'A chalk slate by the Ropewalk door. Small jobs that mostly do themselves, favors for islanders told in halves, and flags from places the two of you have already put right.',
});

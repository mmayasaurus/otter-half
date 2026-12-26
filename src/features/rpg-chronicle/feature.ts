import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-chronicle',
  title: 'The Yarn',
  tagline: 'Dabble wrote it down. Mostly.',
  icon: '🧶',
  description: 'The book of your Adventure: a short recap, every scene with both picks on it, your Splices, and a cabinet of small things you settled together.',
  load: () => import('./App'),
  listed: false,
  featurable: false,
  order: 60,
  status: 'ready',
  needsPartner: false,
  shelf: 'adventure',
  models: ['shared-state'],
  minutes: [1, 5],
  soloPlay: 'full',
  offlineSolo: true,
  keywords: ['recap', 'codex', 'journal', 'story'],
});

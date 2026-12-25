import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-checkin',
  title: 'Fluff-Up',
  tagline: 'A 20-second check on your waters',
  icon: '🫧',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  order: 30,
  needsPartner: false,
  shelf: 'care',
  models: ['shared-state'],
  minutes: [1, 1],
  soloPlay: 'full',
  offlineSolo: true,
  keywords: ['check in', 'check-in', 'mood', 'feeling', 'feelings', 'how am i', 'notebook', 'sky', 'fluff', 'water', 'weather', 'journal'],
  tags: ['check-in', 'feelings', 'private', 'short'],
  description:
    'Drag a little float to where your water is: sparkling, still, choppy or foggy. Add a word if one fits. It stays yours, unless you hang a small sky over your otter or show the whole note and say what would help.',
  quickActions: [{ id: 'fluff', label: 'Fluff up', icon: '🫧', link: '/f/pet-checkin/new' }],
});

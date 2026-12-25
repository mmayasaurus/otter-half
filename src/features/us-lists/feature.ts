import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-lists',
  title: 'Lists',
  tagline: 'Groceries, to-dos and trips, for two',
  icon: '🛒',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['groceries', 'shopping', 'to-do', 'todo', 'checklist', 'packing', 'trip', 'staples', 'errands', 'shop', 'tide run', 'flare', 'template'],
  order: 20,
  needsPartner: false,
  shelf: 'plan',
  models: ['shared-state', 'realtime'],
  minutes: [1, 5],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['shared', 'everyday', 'offline', 'planning'],
  description:
    'One place for the shop, the to-dos and the suitcase. Say the same thing twice and it stays one row, head out and watch the basket fill together, and tick things off with no signal at all.',
  featurable: false,
  quickActions: [{ id: 'add', label: 'Groceries', icon: '🛒', link: '/f/us-lists/list/groceries' }],
});

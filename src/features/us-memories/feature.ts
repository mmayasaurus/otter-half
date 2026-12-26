import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-memories',
  title: 'Driftwood',
  tagline: 'Where your moments wash up and stay',
  icon: '🪵',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['memories', 'photos', 'timeline', 'scrapbook', 'jokes', 'laugh'],
  order: 60,
  needsPartner: false,
  shelf: 'remember',
  models: ['shared-state'],
  minutes: [1, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['photos', 'memories'],
  description: 'Every date, first, laugh and ordinary Tuesday you two decide to keep, washed up on one long shoreline.',
  quickActions: [
    { id: 'keep', label: 'Keep a memory', icon: '🪵', link: link('us-memories', '/new') },
    { id: 'laugh', label: 'Bank a laugh', icon: '😂', link: link('us-memories', '/vault/add') },
  ],
});

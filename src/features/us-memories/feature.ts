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
  models: ['async-turns', 'shared-state'],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['memories', 'photos', 'jokes', 'cozy'],
  description: 'Every keepsake you two make, on one long beach: photos and notes you keep, dates and milestones that wash up by themselves, and a vault for the jokes only you get. Each memory has room for both of your sides.',
  quickActions: [
    { id: 'keep', label: 'Keep a memory', icon: '🪵', link: '/f/us-memories/new' },
    { id: 'laugh', label: 'Bank a laugh', icon: '😂', link: '/f/us-memories/vault/add' },
  ],
});

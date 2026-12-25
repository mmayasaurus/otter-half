import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-market',
  title: 'Tideline Market',
  tagline: 'A small daily stall, the same on both your phones',
  description: 'Quill the decorator crab and Marigold the garibaldi lay out eight things a day. Try them on, heart up to three, and wrap something with a note for your partner. Everything comes round again.',
  icon: '🦀',
  load: () => import('./App'),
  keywords: ['shop', 'market', 'gift', 'wish', 'store', 'buy'],
  order: 60,
  needsPartner: false,
  shelf: 'care',
  models: ['shared-state'],
  minutes: [1, 5],
  soloPlay: 'full',
  tags: ['cozy', 'gifts', 'dress-up'],
});

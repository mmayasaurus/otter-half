import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-cove',
  title: 'The Cove',
  tagline: "Both otters, today's care, one thumb",
  icon: '🦦',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  order: 1,
  needsPartner: false,
  keywords: ['otter', 'float', 'care', 'raft up', 'low tide', 'breath', 'map', 'home'],
  shelf: 'care',
  models: ['shared-state', 'async-turns'],
  minutes: [1, 3],
  soloPlay: 'full',
  offlineSolo: true,
  featurable: false,
  tags: ['otters', 'self-care', 'cozy'],
  description: 'The water both otters live on. See who is home, do one small thing, hold a paw at night. Rest counts here.',
});

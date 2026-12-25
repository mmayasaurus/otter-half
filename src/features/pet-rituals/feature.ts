import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-rituals',
  title: 'Tandem',
  tagline: 'Rituals for two, live or in echo',
  description: 'Leave a breath echo for each other to float along with, wind down with a slow lantern half hour that stays on your own phone, and hold paws at night so nobody drifts.',
  icon: '🤝',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['breath', 'bedtime', 'wind down', 'goodnight', 'paw'],
  order: 60,
  needsPartner: false,
  shelf: 'calm',
  models: ['shared-state', 'realtime'],
  minutes: [1, 30],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['breath', 'bedtime', 'ritual'],
});

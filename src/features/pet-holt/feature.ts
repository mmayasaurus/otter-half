import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-holt',
  title: 'The Holt',
  tagline: 'Your den. A nook each, the rest for both.',
  icon: '🪵',
  load: () => import('./App'),
  keywords: ['den', 'decorate', 'room', 'nook', 'commons', 'furniture', 'home'],
  order: 40,
  needsPartner: false,
  shelf: 'creative',
  models: ['shared-state', 'realtime'],
  minutes: [2, 15],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['decorating', 'cozy', 'shared-home'],
  description: 'The otters’ den under the driftwood roots. Your nook is yours to arrange, the commons belongs to both of you, and nothing in here can ever be thrown away.',
});

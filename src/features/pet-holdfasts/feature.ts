import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-holdfasts',
  title: 'Holdfast Garden',
  tagline: 'Things you are growing together',
  icon: '🌱',
  load: () => import('./App'),
  order: 60,
  needsPartner: false,
  shelf: 'care',
  models: ['shared-state', 'coop'],
  minutes: [1, 3],
  soloPlay: 'full',
  offlineSolo: true,
  keywords: ['garden', 'habit', 'habits', 'ritual', 'rituals', 'kelp', 'holdfast', 'grow', 'together', 'routine', 'lantern'],
  tags: ['care', 'habits', 'rituals', 'garden', 'short'],
  description:
    'A kelp garden under the Float for the things the two of you want more of: a walk, a meal with the phones face down, watering the plants. Every time one happens its stalk climbs towards the light. It only ever grows.',
  quickActions: [{ id: 'plant', label: 'Plant a holdfast', icon: '🌱', link: '/f/pet-holdfasts/plant' }],
});

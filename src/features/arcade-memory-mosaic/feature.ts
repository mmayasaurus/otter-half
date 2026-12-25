import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'arcade-memory-mosaic',
  title: 'Memory Mosaic',
  tagline: 'A jigsaw cut from your own photos',
  icon: '🧩',
  load: () => import('./App'),
  keywords: ['jigsaw', 'puzzle', 'photo', 'picture', 'pieces', 'surprise', 'gift', 'co-op'],
  shelf: 'puzzle',
  models: ['coop', 'shared-state', 'realtime'],
  minutes: [3, 40],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['jigsaw', 'photos', 'slow', 'co-op', 'gift'],
  description:
    'Pick a photo or a Cove scene, cut it into 12 to 96 pieces and leave it out on a table you both share. Join a few pieces whenever you like, or wrap one up as a surprise.',
  needsPartner: false,
});

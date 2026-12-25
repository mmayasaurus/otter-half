import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-jar',
  title: 'Sea-Glass Jar',
  tagline: 'Thank-yous that grow into a mosaic',
  icon: '🫙',
  order: 80,
  needsPartner: false,
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['thanks', 'thank you', 'gratitude', 'appreciation', 'notes', 'mosaic', 'jar'],
  shelf: 'care',
  models: ['shared-state', 'realtime'],
  minutes: [1, 10],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['thanks', 'cozy', 'weekly', 'keepsakes'],
  description: 'Drop a small, specific thank-you into the jar. Some are read straight away, some wait for jar day. Every piece you turn over joins a mosaic that belongs to both of you.',
});

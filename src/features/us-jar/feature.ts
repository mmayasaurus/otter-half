import { link } from '@/core/nav';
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
  keywords: ['thanks', 'gratitude', 'appreciation', 'jar'],
  shelf: 'remember',
  models: ['shared-state', 'same-room'],
  minutes: [1, 5],
  soloPlay: 'prepare',
  offlineSolo: true,
  tags: ['gratitude'],
  quickActions: [{ id: 'thank', label: 'Drop in a thank-you', icon: '🫙', link: link('us-jar', '/new') }],
  description: 'Small, specific thank-yous turn into sea glass, tip out once a week and build a mosaic that only ever grows.',
});

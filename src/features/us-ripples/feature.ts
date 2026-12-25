import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-ripples',
  title: 'Ripples',
  tagline: 'Tiny hellos, long squeezes',
  icon: '🌊',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  order: 12,
  needsPartner: false,
  keywords: ['ping', 'thinking of you', 'hug', 'mood', 'sky', 'squeeze', 'win', 'good news'],
  shelf: 'talk',
  models: ['shared-state', 'realtime'],
  minutes: [1, 5],
  soloPlay: 'prepare',
  offlineSolo: true,
  featurable: false,
  description:
    'One tap says thinking of you; one tap answers. Put a little weather over your otter, share a win and get it cheered properly, or hold a paw pad until both phones beat together. No read receipts, ever.',
  quickActions: [
    { id: 'sky', label: 'My sky', icon: '🌤️', link: '/f/us-ripples/sky' },
    { id: 'squeeze', label: 'Squeeze', icon: '🐾', link: '/f/us-ripples/squeeze' },
    { id: 'win', label: 'Share a win', icon: '🏆', link: '/f/us-ripples/win/new' },
  ],
});

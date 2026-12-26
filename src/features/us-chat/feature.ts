import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-chat',
  title: 'Chat',
  tagline: 'Your own little thread',
  icon: '💬',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['message', 'text', 'talk', 'photo', 'sticker'],
  order: 10,
  needsPartner: false,
  showsConnection: true,
  shelf: 'talk',
  models: ['shared-state', 'realtime'],
  soloPlay: 'prepare',
  offlineSolo: true,
  featurable: false,
  tags: ['messages', 'photos', 'stickers', 'ear-mode'],
  description: 'One private thread for the two of you: messages, photos, stickers and one-tap otters, plus Ear Mode for the days one of you just needs to be heard.',
  quickActions: [{ id: 'write', label: 'Write a message', icon: '💬', link: '/f/us-chat' }],
});

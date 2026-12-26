import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-decks',
  title: 'Lantern Decks',
  tagline: 'A reason to talk. No winners, no homework.',
  icon: '🏮',
  load: () => import('./App'),
  keywords: ['questions', 'conversation', 'cards', 'talk'],
  order: 40,
  needsPartner: false,
  shelf: 'talk',
  models: ['same-room', 'shared-state'],
  minutes: [5, 25],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['conversation'],
  description: 'Light a lantern, draw a few cards and talk. It starts easy, goes a little deeper and always lands somewhere light.',
  quickActions: [{ id: 'one', label: 'Just one card', icon: '🏮', link: '/f/us-decks/one' }],
});

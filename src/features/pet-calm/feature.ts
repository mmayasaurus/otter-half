import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-calm',
  title: 'Still Water',
  tagline: 'Small ways to settle',
  icon: '🌊',
  load: () => import('./App'),
  order: 40,
  needsPartner: false,
  shelf: 'calm',
  minutes: [1, 5],
  soloPlay: 'full',
  offlineSolo: true,
  keywords: ['calm', 'breathe', 'breathing', 'relax', 'grounding', 'muscle release', 'sound', 'rain', 'sleep', 'settle', 'lee'],
  tags: ['calm', 'breathing', 'grounding', 'sound', 'short'],
  description:
    'The quiet pool at the back of the Cove. Breathe with your otter on a slow swell, count your way back into the room, unknot your shoulders, or put rain in your ears. Five minutes at most, works with no signal, and it stays between you and the sea.',
  quickActions: [{ id: 'slow-minute', label: 'One-minute breath', icon: '🌊', link: '/f/pet-calm?tool=breath&pattern=even-tide&seconds=60' }],
});

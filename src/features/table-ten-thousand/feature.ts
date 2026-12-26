import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-ten-thousand',
  title: 'Ten Thousand',
  tagline: 'Fill the basket. Beat the wave.',
  icon: '🎲',
  load: () => import('./App'),
  keywords: ['dice', 'luck', 'push', 'bank', 'points', 'quick'],
  order: 20,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'dice',
  models: ['versus', 'async-turns', 'same-room'],
  minutes: [10, 15],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['classic', 'luck', 'quick'],
  description:
    'Six dice and a basket. Set aside what scores, then choose: carry it up the beach, or throw the rest once more and risk a wave. A turn takes twenty seconds, and your partner gets to watch every throw of it.',
});

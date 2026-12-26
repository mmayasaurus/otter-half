import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-battle',
  title: 'Untanglings',
  tagline: 'Two plans, one shell, one tidy knot',
  description:
    'Plan a round each, seal it, and watch both plans open together. Settle Loose Ends, undo Knots, and find the two Splices only your pair can make. Fray holds an end whenever one of you is elsewhere.',
  icon: '🪢',
  load: () => import('./App'),
  listed: false,
  featurable: false,
  order: 40,
  shelf: 'adventure',
  models: ['coop', 'realtime', 'async-turns'],
  minutes: [2, 12],
  soloPlay: 'stand-in',
  offlineSolo: false,
  needsPartner: false,
});

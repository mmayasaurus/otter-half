// Manifest of Driftwood Tales: branching stories for two, steered by secret votes.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-tales',
  title: 'Driftwood Tales',
  tagline: 'Short stories you steer by secret vote',
  icon: '📖',
  load: () => import('./App'),
  keywords: ['story', 'stories', 'tale', 'read together', 'choose', 'branching', 'bedtime', 'endings', 'party'],
  order: 20,
  shelf: 'party',
  models: ['coop', 'async-turns', 'realtime'],
  minutes: [2, 15],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['story', 'cozy', 'silly', 'bedtime'],
  description: 'You both read the same short tale and vote in secret at every fork. Agree and it runs on; split and it may find a third way. Now and then you each see only half of a scene, and have to tell each other.',
});

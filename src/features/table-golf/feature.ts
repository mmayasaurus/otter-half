import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-golf',
  title: 'Golf',
  tagline: 'Six hidden cards. Fewest strokes wins.',
  icon: '🏖️',
  load: () => import('./App'),
  keywords: ['golf', 'cards', 'six', 'low', 'strokes', 'hidden'],
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'cards',
  models: ['versus', 'async-turns'],
  minutes: [8, 25],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['classic', 'cards', 'hidden'],
  description:
    'Six cards each, face down in the sand, and nobody knows what they are. Swap the mysteries for something better, wash a matching column away to nothing, and pick your moment to close: the other one always gets one last turn.',
});

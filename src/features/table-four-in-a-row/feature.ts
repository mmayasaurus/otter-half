import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-four-in-a-row',
  title: 'Four in a Row',
  tagline: 'Drop sea-glass discs. Four in a line wins.',
  icon: '🪵',
  load: () => import('./App'),
  keywords: ['four', 'line', 'discs', 'rack', 'board'],
  order: 20,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'board',
  models: ['versus', 'async-turns'],
  minutes: [3, 8],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['classic', 'quick', 'strategy'],
  description:
    'A rack the otters lashed together from driftwood. Take turns dropping sea-glass discs into it; the first to line up four wins. One disc with your coffee, the reply at lunch, or a whole match on the sofa.',
});

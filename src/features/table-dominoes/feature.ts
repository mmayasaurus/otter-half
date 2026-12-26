import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-dominoes',
  title: 'Dominoes',
  tagline: 'One winding chain, two racks, no mercy for heavy tiles.',
  icon: '🦴',
  load: () => import('./App'),
  keywords: ['dominoes', 'tiles', 'bones', 'draw', 'block', 'chain'],
  order: 23,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'board',
  models: ['versus', 'async-turns'],
  minutes: [5, 25],
  soloPlay: 'stand-in',
  offlineSolo: true,
  tags: ['classic', 'hidden', 'luck', 'strategy'],
  description:
    'Seven slate tiles each and one winding chain between you. Match the ends, watch what the other one had to draw for, and get rid of the heavy ones before the line jams. One round over a few days, or a hundred points on an evening in.',
});

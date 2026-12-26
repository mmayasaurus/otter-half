import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-gomoku',
  title: 'Gomoku',
  tagline: 'Five in a row. Watch for the quiet stone.',
  icon: '🔘',
  load: () => import('./App'),
  keywords: ['gomoku', 'five in a row', 'line', 'stones', 'board', 'strategy'],
  order: 250,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'board',
  models: ['versus', 'async-turns', 'realtime'],
  minutes: [5, 15],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['classic', 'strategy'],
  description:
    'Thirteen lines each way in the sand, two kinds of stones, and the first five in a row wins. One of you opens with three stones, the other picks a side. A stone at breakfast, the answer at lunch.',
});

import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-checkers',
  title: 'Checkers',
  tagline: "If you can jump, you must. That's where the trouble starts.",
  icon: '👑',
  load: () => import('./App'),
  keywords: ['checkers', 'draughts', 'jump', 'crown', 'board', 'strategy'],
  order: 40,
  needsPartner: false,
  shelf: 'board',
  models: ['versus', 'async-turns', 'realtime'],
  minutes: [10, 20],
  soloPlay: 'full',
  offlineSolo: true,
});

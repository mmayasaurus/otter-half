// Manifest of the match-kit demo. Hidden: reachable at /f/meta-demo-match only, never shown as a tile.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'meta-demo-match',
  title: 'Three in a Row',
  tagline: 'The match kit in one tiny game',
  icon: '🐚',
  load: () => import('./App'),
  keywords: ['demo', 'match', 'tic tac toe'],
  status: 'hidden',
});

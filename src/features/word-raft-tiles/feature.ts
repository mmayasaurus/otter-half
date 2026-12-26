import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-raft-tiles',
  title: 'Raft Tiles',
  tagline: 'A slow crossword of driftwood letters, one turn at a time',
  icon: '🪵',
  load: () => import('./App'),
  keywords: ['crossword', 'tiles', 'letters', 'board', 'turns', 'co-op'],
  needsPartner: false,
  shelf: 'word',
  models: ['versus', 'coop', 'async-turns'],
  minutes: [2, 5],
  soloPlay: 'full',
  offlineSolo: true,
  // The lobby and the board say themselves what waits for a connection.
  showsConnection: true,
  description:
    'Lay driftwood letters across an eleven-square raft and pass it back and forth all week. Play against each other, build one raft together, or let a visiting otter take the other side.',
});

import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';
import { useWellToday } from './today';

export default defineFeature({
  id: 'arcade-tidestack',
  title: 'Tidestack',
  tagline: 'Stack driftwood, hold back the tide',
  icon: '🪵',
  load: () => import('./App'),
  needsPartner: false,
  keywords: ['stacker', 'blocks', 'tide', 'driftwood', 'falling', 'sprint', 'duel', 'puzzle'],
  shelf: 'arcade',
  models: ['versus', 'coop', 'async-turns', 'realtime'],
  minutes: [2, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['action', 'ghost', 'live-duel', 'co-op'],
  description:
    'Driftwood drifts down, water comes up. Fill rows to wash them away and push the tide back under your raft. Play on alone, race each other’s echoes, send swells in a live duel, or sail one shared well three pieces at a time.',
  todayItem: useWellToday,
  quickActions: [
    { id: 'endless', label: 'Rising Tide', icon: '🌊', link: link('arcade-tidestack', '/play/endless') },
    { id: 'well', label: 'Shared well', icon: '🪵', link: link('arcade-tidestack', '/well') },
  ],
});

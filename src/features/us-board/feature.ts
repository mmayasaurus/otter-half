// Manifest of the Drift Board.
import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-board',
  title: 'Drift Board',
  tagline: 'Doodles, notes and photos, pinned for each other',
  icon: '📌',
  order: 16,
  load: () => import('./App'),
  widget: () => import('./Widget'),
  needsPartner: false,
  keywords: ['doodle', 'draw', 'note', 'sticky', 'photo', 'pinboard', 'fridge', 'sketch'],
  shelf: 'creative',
  models: ['shared-state', 'realtime'],
  minutes: [1, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['drawing', 'photos'],
  quickActions: [
    { id: 'note', label: 'Pin a note', icon: '📝', link: link('us-board', '/note/new') },
    { id: 'gift', label: 'Doodle note', icon: '🎁', link: link('us-board', '/gift') },
  ],
  description: 'The fridge door of your raft. Pin a note, a photo or a wobbly drawing, or draw on the same page together.',
});

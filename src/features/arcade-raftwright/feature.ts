import { link } from '@/core/nav';
import type { FeatureManifest } from '@/core/registry';

const manifest: FeatureManifest = {
  id: 'arcade-raftwright',
  title: 'Raftwright',
  tagline: 'Fit plank bundles, raise masts, launch a fleet',
  icon: '🛶',
  load: () => import('./App'),
  shelf: 'puzzle',
  keywords: ['raft', 'wood', 'block', 'fit', 'puzzle', 'deck', 'plank', 'fleet'],
  models: ['coop', 'async-turns', 'versus'],
  minutes: [2, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['puzzle', 'no-timer', 'co-op', 'async', 'relaxed'],
  description: 'Drag driftwood bundles onto a small deck. Full rows become planks, full columns become masts, and finishing both at once launches a raft section. Build one Shared Deck a bundle at a time, or race the same twenty bundles.',
  quickActions: [
    { id: 'shared', label: 'Shared Deck', icon: '🛶', link: link('arcade-raftwright', '/shared') },
    { id: 'deck20', label: 'Deck of 20', icon: '🪵', link: link('arcade-raftwright', '/play/deck20') },
  ],
};

export default manifest;

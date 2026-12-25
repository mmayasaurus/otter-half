import type { FeatureManifest } from '@/core/registry';

const manifest: FeatureManifest = {
  id: 'arcade-raftwright',
  title: 'Raftwright',
  tagline: 'Fit plank bundles, raise masts, launch a fleet',
  icon: '🛶',
  load: () => import('./App'),
  keywords: ['raft', 'wood', 'block', 'fit', 'puzzle', 'deck', 'plank', 'fleet'],
  models: ['coop', 'async-turns', 'versus'],
  minutes: [2, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['puzzle', 'no-timer', 'co-op', 'async', 'relaxed'],
  description: 'Drag driftwood bundles onto a small deck. Full rows become planks, full columns become masts, and finishing both at once launches a raft section. Build one Shared Deck a bundle at a time, or race the same twenty bundles.',
  quickActions: [
    { label: 'Shared Deck', icon: '🛶', to: '/shared' },
    { label: 'Deck of 20', icon: '🪵', to: '/play/deck20' },
  ],
};

export default manifest;

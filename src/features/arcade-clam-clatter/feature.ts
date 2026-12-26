import { link } from '@/core/nav';
import type { FeatureManifest } from '@/core/registry';

const manifest: FeatureManifest = {
  id: 'arcade-clam-clatter',
  title: 'Clam Clatter',
  tagline: 'Bounce pearls, open clams, hold the beach',
  icon: '🐚',
  load: () => import('./App'),
  shelf: 'arcade',
  keywords: ['clam', 'pearl', 'bounce', 'aim', 'wall', 'launch', 'angle', 'beach'],
  models: ['coop', 'versus', 'async-turns', 'shared-state'],
  minutes: [1, 6],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['arcade', 'no-timer', 'co-op', 'async', 'relaxed'],
  description: 'Aim once, let go, and a cupful of pearls clatters up into a wall of snoozing clams. Knock them open before the wall reaches your beach. Hold one Shared Wall a launch at a time, or give the same wall fifteen goes each.',
  quickActions: [
    { id: 'wall', label: 'Shared Wall', icon: '🐚', link: link('arcade-clam-clatter', '/wall') },
    { id: 'launch15', label: 'Fifteen Launches', icon: '🫧', link: link('arcade-clam-clatter', '/play/launch15') },
  ],
};

export default manifest;

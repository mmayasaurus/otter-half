// Manifest of the services demo. Hidden: reachable at /f/meta-services-demo only, never shown as a tile.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'meta-services-demo',
  title: 'Services demo',
  tagline: 'Wallet, inbox, feed, stats, streaks and settings on one page',
  icon: '🧰',
  load: () => import('./App'),
  keywords: ['demo', 'services', 'wallet', 'inbox'],
  status: 'hidden',
});

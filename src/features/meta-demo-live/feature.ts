// Manifest of the live-kit demo. Hidden: reachable at /f/meta-demo-live only, never shown as a tile.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'meta-demo-live',
  title: 'Live kit demo',
  tagline: 'A tap race and a mind-meld, on the live kit',
  icon: '🌊',
  load: () => import('./App'),
  keywords: ['demo', 'live', 'realtime', 'room'],
  status: 'hidden',
});

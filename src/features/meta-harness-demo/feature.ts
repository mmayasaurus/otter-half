// Manifest of the "hello world" feature. Hidden: reachable at /f/meta-harness-demo only, never shown as a tile.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'meta-harness-demo',
  title: 'Pebble Pile',
  tagline: 'The smallest real feature — copy me',
  icon: '🪨',
  load: () => import('./App'),
  keywords: ['demo', 'hello world'],
  status: 'hidden',
});

// Manifest of Urchin Hunt.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'arcade-urchin-hunt',
  title: 'Urchin Hunt',
  tagline: 'Tiptoe through a tide pool of sleepy urchins',
  icon: '🌊',
  load: () => import('./App'),
  keywords: ['urchin', 'sweeper', 'numbers', 'logic', 'puzzle', 'tide pool', 'hunt', 'kelp'],
});

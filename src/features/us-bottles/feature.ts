// Manifest of Bottle Notes.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-bottles',
  title: 'Bottle Notes',
  tagline: "Letters that open now, later, or when it's time",
  icon: '💌',
  order: 35,
  needsPartner: false,
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['letter', 'note', 'open when', 'time capsule'],
});

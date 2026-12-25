// Manifest of "Us" — the page about the two of you.
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-almanac',
  title: 'Us',
  tagline: 'Your days, your dates, your numbers',
  icon: '📖',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['anniversary', 'days', 'milestones', 'dates', 'settings'],
  order: 90,
  models: ['shared-state'],
  featurable: false,
});

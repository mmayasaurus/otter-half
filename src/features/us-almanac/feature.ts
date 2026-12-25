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
  shelf: 'remember',
  models: ['shared-state'],
  minutes: [1, 3],
  soloPlay: 'full',
  offlineSolo: true,
  featurable: false,
  tags: ['milestones'],
  description: 'Your days together, the dates that matter and everything you two have done here, on one calm page.',
});

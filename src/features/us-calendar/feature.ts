import { defineFeature } from '@/core/registry';
import { link } from '@/core/nav';

export default defineFeature({
  id: 'us-calendar',
  title: 'Calendar',
  tagline: 'Mine, yours and ours, in one place',
  icon: '🗓️',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['event', 'date', 'plan', 'countdown', 'anniversary', 'birthday', 'trip', 'reminder', 'someday'],
  order: 25,
  needsPartner: false,
  shelf: 'plan',
  models: ['shared-state'],
  minutes: [1, 5],
  soloPlay: 'full',
  offlineSolo: true,
  featurable: false,
  tags: ['calendar', 'countdown', 'reminders', 'trips', 'surprises'],
  description:
    'One calendar for both of you: type a plan in a line, keep undated ideas in the Someday tray, count down to the days that matter, '
    + 'and put a wrapped surprise on your partner’s calendar.',
  quickActions: [
    { id: 'new', label: 'New plan', icon: '➕', link: link('us-calendar', '/new') },
    { id: 'countdowns', label: 'Countdowns', icon: '⏳', link: link('us-calendar', '/countdowns') },
  ],
});

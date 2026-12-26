// Manifest of Wishes. The description leaves the stash's contents out on purpose: this is on both phones.
import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-wishes',
  title: 'Wishes',
  tagline: 'Dreams you share, hints you leave, secrets you keep',
  icon: '🌠',
  order: 65,
  needsPartner: false,
  load: () => import('./App'),
  widget: () => import('./Widget'),
  settings: () => import('./Settings'),
  keywords: ['dreams', 'someday', 'wishlist', 'gift', 'ideas', 'birthday'],
  quickActions: [{ id: 'new', label: 'Add a dream', icon: '🌠', link: link('us-wishes', '/new') }],
});

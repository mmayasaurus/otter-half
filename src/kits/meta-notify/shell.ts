// How the kit reaches the app shell. Bundled eagerly: types and lazy loaders only.
import { defineShell } from '@/core/registry';

const wake = () => import('./shell/Wake');

export default defineShell({
  id: 'meta-notify',
  routes: [
    { path: '/inbox', load: () => import('./shell/Inbox'), tab: 'home' },
    { path: '/wake', load: wake, tab: 'home' },
    { path: '/activity', load: wake, tab: 'home' }, // the built-in screen's address
    // meta-settings mounts the same panel at the same address; its screen wins where both exist.
    { path: '/settings/notifications', load: () => import('./shell/Prefs'), tab: 'home', priority: -1 },
  ],
  blocks: {
    'app.overlay': [{ id: 'toasts', load: () => import('./shell/Overlay'), order: 10 }],
  },
});

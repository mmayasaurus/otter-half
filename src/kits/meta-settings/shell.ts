// How the Locker reaches the app shell. Bundled eagerly: types and lazy loaders only.
import { defineShell } from '@/core/registry';

const locker = () => import('./screens/SettingsScreen'); // finds its page from the path

export default defineShell({
  id: 'meta-settings',
  routes: [
    { path: '/settings', load: locker, tab: 'home' },
    { path: '/settings/*', load: locker, tab: 'home' },
    { path: '/aboard', load: () => import('./recovery/ComeAboardScreen'), fullscreen: true },
  ],
  blocks: {
    'app.overlay': [{ id: 'runtime', load: () => import('./runtime/LockerRuntime'), order: 10 }],
    'home.cards': [{ id: 'locker', load: () => import('./runtime/homeCard'), order: 5 }],
  },
});

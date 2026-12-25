// How the kit reaches the app shell. Bundled eagerly: types and defineShell only, everything else is lazy.
import { defineShell } from '@/core/registry';

export default defineShell({
  id: 'meta-seasons',
  routes: [{ path: '/almanac/*', load: () => import('./screens/AlmanacScreen'), tab: 'home' }], // also matches '/almanac'
  blocks: {
    'app.overlay': [{ id: 'almanac-runtime', load: () => import('./Runtime'), order: 40 }],
    'home.cards': [{ id: 'almanac', load: () => import('./blocks/HomeBlock'), order: 30 }],
    'settings.sections': [{ id: 'almanac', load: () => import('./blocks/SettingsBlock'), order: 70 }],
    'meta-recap.sources': [{ id: 'almanac', load: () => import('./blocks/RecapSource') }],
  },
});

// How the Logbook reaches the app shell. Bundled eagerly: types and lazy loaders only.
import { defineShell } from '@/core/registry';

export default defineShell({
  id: 'meta-keepsakes',
  routes: [{ path: '/logbook/*', load: () => import('./screens/Logbook'), tab: 'home' }],
  blocks: {
    'app.overlay': [{ id: 'toasts', load: () => import('./blocks/Overlay'), order: 60 }],
    'settings.sections': [{ id: 'logbook', load: () => import('./blocks/Settings'), order: 60 }],
  },
});

// How the kit reaches the app shell. Bundled eagerly: types and lazy loaders only.
import { defineShell } from '@/core/registry';

export default defineShell({
  id: 'meta-home',
  routes: [{ path: '/', load: () => import('./blocks/FloatRoute'), tab: 'home', showsConnection: true }],
  blocks: {
    'app.overlay': [{ id: 'touch-host', load: () => import('./blocks/Overlay'), order: 20 }],
    'settings.sections': [{ id: 'float', load: () => import('./blocks/Settings'), order: 55 }],
  },
});

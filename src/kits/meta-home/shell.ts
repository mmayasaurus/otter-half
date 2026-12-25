// How the kit reaches the app shell. Bundled eagerly: types and lazy loaders only.
import { defineShell } from '@/core/registry';

// TEMPORARY while the route is being verified under load: only pages that ask for the Float get it at '/'.
const trial = typeof localStorage !== 'undefined' && localStorage.getItem('meta-home.trial') === '1';

export default defineShell({
  id: 'meta-home',
  routes: !trial ? [] : [{ path: '/', load: () => import('./blocks/FloatRoute'), tab: 'home' }],
  blocks: {
    'app.overlay': [{ id: 'touch-host', load: () => import('./blocks/Overlay'), order: 20 }],
    'settings.sections': [{ id: 'float', load: () => import('./blocks/Settings'), order: 55 }],
  },
});

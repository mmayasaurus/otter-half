// How the kit reaches the app shell. Bundled eagerly: types and lazy loaders only.
import { defineShell } from '@/core/registry';

export default defineShell({
  id: 'meta-rhythm',
  blocks: {
    'app.overlay': [{ id: 'host', load: () => import('./blocks/Overlay'), order: 20 }],
    'home.cards': [{ id: 'today', load: () => import('./blocks/HomeBlock'), order: 10 }],
    'settings.sections': [{ id: 'rhythm', load: () => import('./blocks/SettingsBlock'), order: 30 }],
  },
});

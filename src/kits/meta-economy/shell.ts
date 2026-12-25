// How the kit reaches the app shell. Bundled eagerly: types and lazy loaders only.
import { defineShell } from '@/core/registry';

export default defineShell({
  id: 'meta-economy',
  routes: [{ path: '/purse', load: () => import('./ui/purse/PurseScreen'), tab: 'home' }],
  blocks: {
    'app.overlay': [{ id: 'economy-host', load: () => import('./ui/Host') }],
    'settings.sections': [{ id: 'economy', load: () => import('./ui/SettingsSection'), order: 40 }],
  },
});

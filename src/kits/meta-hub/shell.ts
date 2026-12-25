// What the Compass adds to the app shell. Bundled eagerly, so it imports nothing but defineShell.
import { defineShell } from '@/core/registry';

const pillar = () => import('./screens/PillarRoute'); // reads the pillar from the path

export default defineShell({
  id: 'meta-hub',
  routes: [
    { path: '/hub', load: () => import('./screens/HubScreen'), tab: 'home' },
    { path: '/hub/:pillar', load: pillar, tab: 'home' },
    { path: '/cove', load: pillar, tab: 'cove' },
    { path: '/together', load: pillar, tab: 'together' },
    { path: '/play', load: pillar, tab: 'play' },
    { path: '/adventure', load: pillar, tab: 'adventure' },
  ],
  blocks: {
    'app.overlay': [{ id: 'hub-runtime', load: () => import('./blocks/HubRuntime') }],
    'settings.sections': [{ id: 'hub-settings', load: () => import('./blocks/HubSettings'), order: 60 }],
  },
});

// How the kit reaches the app shell. Bundled eagerly: types and lazy loaders only.
import { defineShell } from '@/core/registry';

export default defineShell({
  id: 'pet-cove-kit',
  blocks: { 'app.overlay': [{ id: 'cove-area', load: () => import('./blocks/CoveArea'), order: 90 }] },
});

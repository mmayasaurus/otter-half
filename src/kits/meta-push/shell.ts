import { defineShell } from '@/core/registry';

export default defineShell({
  id: 'meta-push',
  blocks: {
    'app.overlay': [
      { id: 'runtime', order: 90, load: () => import('./ui/PushRuntime') },
      { id: 'offer', order: 91, load: () => import('./ui/PushOfferChip') },
    ],
    'meta-settings.push': [{ id: 'card', load: () => import('./ui/PushStateCard') }],
  },
});

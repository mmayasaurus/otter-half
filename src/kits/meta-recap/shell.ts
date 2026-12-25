// How the kit reaches the app shell. Bundled eagerly: types and defineShell only, everything else is lazy.
import { defineShell } from '@/core/registry';

export default defineShell({
  id: 'meta-recap',
  routes: [
    { path: '/report', load: () => import('./blocks/ReportScreen'), tab: 'home' },
    // :week, raft-day/:month and first-season
    { path: '/report/*', load: () => import('./blocks/ReportScreen'), tab: 'home' },
  ],
  blocks: {
    'app.overlay': [{ id: 'recap-host', load: () => import('./blocks/Host'), order: 60 }],
    'home.top': [{ id: 'ashore', load: () => import('./blocks/Ashore'), order: 10 }],
    'home.cards': [
      { id: 'raft-day', load: () => import('./blocks/RaftDayTile'), order: 5 },
      { id: 'first-season', load: () => import('./blocks/FirstSeasonTile'), order: 6 },
      { id: 'report', load: () => import('./blocks/ReportTile'), order: 10 },
    ],
    'settings.sections': [{ id: 'recap', load: () => import('./blocks/Settings'), order: 65 }],
  },
});

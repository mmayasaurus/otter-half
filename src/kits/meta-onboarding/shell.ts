// What Launch Day adds to the app shell. Bundled eagerly, so it imports nothing but defineShell.
import { defineShell } from '@/core/registry';

// Chromium offers its install prompt once, soon after the page has loaded and long before a screen of this kit has.
// platform.ts picks it up from here.
export const early: { prompt: Event | null; tell: (() => void) | null } = { prompt: null, tell: null };
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    early.prompt = event;
    early.tell?.();
  });
}

const welcome = () => import('./blocks/WelcomeRoute');
const join = () => import('./blocks/JoinRoute');

export default defineShell({
  id: 'meta-onboarding',
  routes: [
    { path: '/install', load: () => import('./blocks/InstallRoute'), fullscreen: true },
    { path: '/welcome', load: welcome, fullscreen: true },
    { path: '/welcome/*', load: welcome, fullscreen: true },
    { path: '/join', load: join, fullscreen: true },
    { path: '/join/:code', load: join, fullscreen: true },
  ],
  blocks: {
    'app.overlay': [{ id: 'launch-day', load: () => import('./blocks/Overlay'), order: 30 }],
    'home.cards': [
      { id: 'crates', load: () => import('./blocks/CratesBlock'), order: 20 },
      { id: 'planks', load: () => import('./blocks/PlanksBlock'), order: 35 },
    ],
    'settings.sections': [{ id: 'first-week', load: () => import('./blocks/SettingsBlock'), order: 58 }],
    'meta-home.invite': [{ id: 'invite', load: () => import('./blocks/InviteBlock') }],
    'meta-recap.sources': [{ id: 'first-week', load: () => import('./blocks/RecapSource') }],
  },
});

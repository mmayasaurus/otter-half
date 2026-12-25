// Composition (spec 3.1): what the app plugs into the Float. Called at most once, before the first render.
import { DEFAULT_LINKS } from './config';
import { port } from './port';
import type { HomeLinks, HomeWiring } from './types';

let current: HomeWiring = {};
let rendered = false;

export function configureHome(wiring: HomeWiring): void {
  if (rendered) {
    // Hooks are read from the wiring at fixed places, so it must not change under a mounted screen.
    console.warn('[meta-home] configureHome was called after the Float rendered; ignored');
    return;
  }
  current = { ...current, ...wiring };
}

export function getWiring(): HomeWiring {
  return current;
}

/** Called by the components that run wiring hooks: from here on the wiring is frozen. */
export function freezeWiring(): HomeWiring {
  rendered = true;
  return current;
}

/** Where the Float's links lead. One whose owner is not in this build falls back to the shell's own screen. */
export function homeLinks(): Omit<HomeLinks, 'purse'> & { purse: string | null } {
  const p = port();
  const l = DEFAULT_LINKS;
  return {
    cove: p.hasFeature('pet-cove') ? l.cove : '/cove',
    invite: p.hasScreen(l.invite) ? l.invite : '/invite',
    inbox: l.inbox,
    purse: p.hasScreen(l.purse) ? l.purse : null,
    wake: p.hasScreen(l.wake) ? l.wake : '/activity',
    settings: l.settings,
    hub: p.hasScreen(l.hub) ? l.hub : '/play',
    ...current.links,
  };
}

/** Tests and the demo page only. */
export function resetWiring(): void {
  current = {};
  rendered = false;
}

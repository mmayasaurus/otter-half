// Quick dock (spec 4.12): always exactly four actions.
import { HOME } from '../config';
import { STRINGS } from '../strings';
import type { DockAction } from '../types';

export const BUILT_IN_DOCK: readonly DockAction[] = [
  { key: 'meta:play', moduleId: 'meta', group: 'meta', id: 'play', label: STRINGS['dock.play'], icon: '🎲', link: '/hub/play' },
  { key: 'meta:inbox', moduleId: 'meta', group: 'meta', id: 'inbox', label: STRINGS['dock.inbox'], icon: '🍾', link: '/inbox' },
  { key: 'meta:hub', moduleId: 'meta', group: 'meta', id: 'hub', label: STRINGS['dock.hub'], icon: '🧭', link: '/hub' },
  { key: 'meta:purse', moduleId: 'meta', group: 'meta', id: 'purse', label: STRINGS['dock.purse'], icon: '🐚', link: '/purse' },
  { key: 'meta:logbook', moduleId: 'meta', group: 'meta', id: 'logbook', label: STRINGS['dock.logbook'], icon: '📖', link: '/logbook' },
];

/** `module:*` means that module's first action. */
export const DEFAULT_DOCK_WISHES: readonly string[] = ['us-chat:*', 'us-lists:*', 'pet-checkin:*', 'meta:play'];
const FILL_ORDER: readonly string[] = ['meta:play', 'meta:inbox', 'meta:hub', 'meta:purse', 'meta:logbook'];

/** Every action the dock may hold: the given module actions plus the built-ins, without duplicate keys. */
export function allDockActions(available: readonly DockAction[]): DockAction[] {
  const seen = new Set<string>();
  const out: DockAction[] = [];
  for (const a of [...available, ...BUILT_IN_DOCK]) {
    if (seen.has(a.key)) continue;
    seen.add(a.key);
    out.push(a);
  }
  return out;
}

/**
 * The four dock actions for a saved list (or the default wish list when null). Entries that are not available are
 * dropped; empty slots fill from the built-ins. The result always has exactly four distinct actions.
 */
export function resolveDock(saved: readonly string[] | null | undefined, available: readonly DockAction[]): DockAction[] {
  const all = allDockActions(available);
  const find = (wish: string): DockAction | undefined => {
    if (wish.endsWith(':*')) {
      const moduleId = wish.slice(0, -2);
      return all.find((a) => a.moduleId === moduleId);
    }
    return all.find((a) => a.key === wish);
  };
  const out: DockAction[] = [];
  const push = (a: DockAction | undefined): void => {
    if (a && out.length < HOME.DOCK_SLOTS && !out.some((x) => x.key === a.key)) out.push(a);
  };
  for (const wish of saved ?? DEFAULT_DOCK_WISHES) push(find(wish));
  for (const key of FILL_ORDER) push(find(key));
  return out;
}

/** Move the entry at `index` one place up (-1) or down (+1); out-of-range moves return the list unchanged. */
export function moveDockEntry(keys: readonly string[], index: number, by: -1 | 1): string[] {
  const to = index + by;
  if (index < 0 || index >= keys.length || to < 0 || to >= keys.length) return [...keys];
  const next = [...keys];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

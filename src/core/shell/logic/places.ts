// Where am I in the app? Tabs, shell routes, and the words used for presence ("Sam is in Lists").
import type { Category, Feature } from '@/core/registry';

export type TabId = 'home' | 'cove' | 'together' | 'play' | 'adventure';

export const TABS: Array<{ id: TabId; path: string; label: string }> = [
  { id: 'home', path: '/', label: 'Home' },
  { id: 'cove', path: '/cove', label: 'Cove' },
  { id: 'together', path: '/together', label: 'Together' },
  { id: 'play', path: '/play', label: 'Play' },
  { id: 'adventure', path: '/adventure', label: 'Adventure' },
];

const HUB_OF: Record<Category, TabId> = { cove: 'cove', together: 'together', play: 'play', adventure: 'adventure', system: 'home' };

/** The feature id of an in-app path, or null outside a feature. */
export function featureIdOf(path: string): string | null {
  const m = path.match(/^\/f\/([^/?#]+)/);
  return m ? m[1] : null;
}

/** Which tab is lit for a path. Features light their hub's tab; inbox, activity and settings belong to Home. */
export function tabForPath(path: string, features: Feature[]): TabId {
  const clean = path.replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
  for (const tab of TABS) if (tab.path !== '/' && (clean === tab.path || clean.startsWith(`${tab.path}/`))) return tab.id;
  const id = featureIdOf(clean);
  if (id) {
    const f = features.find((x) => x.id === id);
    return f ? HUB_OF[f.category] : 'home';
  }
  return 'home';
}

/** The tab bar is shown on the top-level screens only; inside a feature the screen is the feature's. */
export function showsTabBar(path: string): boolean {
  const clean = path.replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
  return TABS.some((t) => t.path === clean);
}

/**
 * What we tell the partner about where we are: the top-level screen or the feature id — never the sub-path,
 * so a private journal entry or a surprise draft does not leak through its address.
 */
export function presenceAt(path: string): string {
  const id = featureIdOf(path);
  if (id) return `/f/${id}`;
  const clean = path.replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
  const top = `/${clean.split('/').filter(Boolean)[0] ?? ''}`;
  return top;
}

const PLACE_WORDS: Record<string, string> = {
  '/': 'on Home',
  '/cove': 'in the Cove',
  '/together': 'browsing Together',
  '/play': 'browsing Play',
  '/adventure': 'at Adventure',
  '/inbox': 'reading the inbox',
  '/activity': 'looking back at the Wake',
  '/settings': 'in Settings',
};

/** "in Lists", "on Home" — or null when the place is unknown (then we just say they are here). */
export function describePlace(at: string | null | undefined, features: Feature[]): string | null {
  if (!at) return null;
  const id = featureIdOf(at);
  if (id) {
    const f = features.find((x) => x.id === id);
    // Hidden and unlisted screens are not named.
    return f && f.status !== 'hidden' ? `in ${f.title}` : null;
  }
  return PLACE_WORDS[presenceAt(at)] ?? null;
}

/** "Sam is in Lists" / "Sam is here too" / null when offline. */
export function presenceLine(name: string, online: boolean, at: string | null | undefined, features: Feature[]): string | null {
  if (!online) return null;
  const place = describePlace(at, features);
  return place ? `${name} is ${place}` : `${name} is here too`;
}

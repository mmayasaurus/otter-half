// Navigation shared by the shell, the UI kit and every feature. History-API routing on top of wouter.
// Features are mounted at /f/<feature-id> and own every path below it.
import { useMemo } from 'react';
import { useLocation, useSearch } from 'wouter';
import { navigate } from 'wouter/use-browser-location';

export const FEATURE_BASE = '/f';

/** Absolute in-app path of a feature screen: link('us-lists', '/list/abc') → '/f/us-lists/list/abc'. */
export function link(featureId: string, sub = ''): string {
  const tail = sub && !sub.startsWith('/') ? `/${sub}` : sub;
  return `${FEATURE_BASE}/${featureId}${tail === '/' ? '' : tail}`;
}

/** How many in-app screens have been pushed in this tab (0 right after a cold deep link or a reload). */
function depth(): number {
  const state = window.history.state as { ohDepth?: number } | null;
  return typeof state?.ohDepth === 'number' ? state.ohDepth : 0;
}

/** Navigate to an absolute in-app path. */
export function go(path: string, opts: { replace?: boolean } = {}): void {
  const d = depth();
  navigate(path, { replace: opts.replace, state: { ohDepth: opts.replace ? d : d + 1 } });
}

/** The screen "above" a path: a feature's sub-screen → one level up; a feature root or hub → home. */
export function parentOf(path: string): string {
  const clean = path.replace(/\/+$/, '');
  const m = clean.match(/^\/f\/([^/]+)(\/.*)?$/);
  if (m) {
    if (!m[2]) return '/';
    return `${FEATURE_BASE}/${m[1]}${m[2].replace(/\/[^/]*$/, '')}`;
  }
  return clean.replace(/\/[^/]*$/, '') || '/';
}

/** Go back. After a cold deep link (nothing to go back to inside the app) this goes to the parent screen. */
export function back(): void {
  if (depth() > 0) window.history.back();
  else go(parentOf(window.location.pathname), { replace: true });
}

/** Match '/list/:listId' (and a trailing '*') against a path. Returns the params, or null when it does not match. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const want = pattern.split('/').filter(Boolean);
  const have = path.split('/').filter(Boolean);
  const params: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    const seg = want[i];
    if (seg === '*') {
      params['*'] = have.slice(i).map(safeDecode).join('/');
      return params;
    }
    if (i >= have.length) return null;
    if (seg.startsWith(':')) params[seg.slice(1)] = safeDecode(have[i]);
    else if (seg !== have[i]) return null;
  }
  return have.length === want.length ? params : null;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export interface Nav {
  /** The feature this screen belongs to, or null outside a feature (home, hubs, settings). */
  featureId: string | null;
  /** Path inside the current feature ('/', '/list/abc'); outside a feature, the full path. */
  path: string;
  /** Full in-app path. */
  full: string;
  /** Query parameters of the current screen; the object keeps its identity until the query changes. */
  query: URLSearchParams;
  /** Push a screen inside the current feature (or an absolute path when outside a feature). */
  go(sub: string, opts?: { replace?: boolean }): void;
  /** Open another feature, optionally at a sub-path. */
  open(featureId: string, sub?: string, opts?: { replace?: boolean }): void;
  back(): void;
  home(): void;
  /** Match a pattern such as '/list/:listId' against `path`. */
  match(pattern: string): Record<string, string> | null;
}

export function useNav(): Nav {
  const [loc] = useLocation();
  const search = useSearch();
  const query = useMemo(() => new URLSearchParams(search), [search]);
  return useMemo<Nav>(() => {
    const m = loc.match(/^\/f\/([^/]+)(\/.*)?$/);
    const featureId = m ? m[1] : null;
    const path = m ? m[2] || '/' : loc;
    return {
      featureId,
      path,
      full: loc,
      query,
      go: (sub, opts) => go(featureId ? link(featureId, sub) : sub, opts),
      open: (id, sub, opts) => go(link(id, sub), opts),
      back,
      home: () => go('/'),
      match: (pattern) => matchPath(pattern, path),
    };
  }, [loc, query]);
}

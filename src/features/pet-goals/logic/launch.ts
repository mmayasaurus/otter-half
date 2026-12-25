// Launch goals: a stored deep link is split back into (feature, path) and sent off with a return address.
import { LAUNCHES } from '../content/launches';
import type { LaunchTarget } from '../content/launches';

export interface ParsedLink {
  /** the feature id after /f/ */
  feature: string;
  /** path inside that feature, always starting with '/', query included */
  path: string;
}

const FEATURE_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/;

/** Split an in-app deep link ('/f/pet-calm/?tool=breath') into its feature and inner path; null when it is not one. */
export function parseLink(deepLink: string | null | undefined): ParsedLink | null {
  if (typeof deepLink !== 'string') return null;
  const m = deepLink.trim().match(/^\/f\/([^/?#]+)([^#]*)(#.*)?$/);
  if (!m) return null;
  const feature = m[1];
  if (!FEATURE_ID.test(feature)) return null;
  const rest = m[2] ?? '';
  let path: string;
  if (rest === '') path = '/';
  else if (rest.startsWith('?')) path = `/${rest}`;
  else if (rest.startsWith('/')) path = rest;
  else return null;
  return { feature, path };
}

/** The same path with extra query parameters appended (values are URI-encoded). */
export function appendQuery(path: string, params: Record<string, string>): string {
  const pairs = Object.entries(params).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  if (pairs.length === 0) return path;
  const joiner = path.includes('?') ? (path.endsWith('?') || path.endsWith('&') ? '' : '&') : '?';
  return `${path}${joiner}${pairs.join('&')}`;
}

/**
 * Where a launch goal's tap goes: the exercise's own link plus `item` (so the exercise logs its care entry against
 * this goal) and `from` (where "done" brings the person back to).
 */
export function withReturn(target: ParsedLink, itemId: string, returnLink: string): ParsedLink {
  return { feature: target.feature, path: appendQuery(target.path, { item: itemId, from: returnLink }) };
}

/** The inner Forage path a launched exercise returns to. */
export function returnPath(itemId: string): string {
  return `/?returned=${encodeURIComponent(itemId)}`;
}

function normalise(path: string): string {
  const [pathname, query = ''] = path.split('?');
  const params = query.split('&').filter(Boolean).sort().join('&');
  const clean = pathname.replace(/\/+$/, '') || '/';
  return params ? `${clean}?${params}` : clean;
}

/** The catalog row a stored launch link points at, if any (links written by other modules may match none). */
export function launchTargetOf(deepLink: string | null | undefined): LaunchTarget | undefined {
  const parsed = parseLink(deepLink);
  if (!parsed) return undefined;
  const want = normalise(parsed.path);
  return LAUNCHES.find((l) => l.module === parsed.feature && normalise(l.path) === want);
}

/** A readable label for any launch link: the catalog label, or a neutral fallback for links we do not know. */
export function launchLabel(deepLink: string | null | undefined): string | undefined {
  if (!parseLink(deepLink)) return undefined;
  return launchTargetOf(deepLink)?.label ?? 'An exercise';
}

/** Parse a query string ('?a=1&b=two' or 'a=1&b=two') into decoded pairs; malformed pieces are dropped. */
export function parseQuery(search: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!search) return out;
  for (const piece of search.replace(/^\?/, '').split('&')) {
    if (!piece) continue;
    const eq = piece.indexOf('=');
    const rawKey = eq === -1 ? piece : piece.slice(0, eq);
    const rawValue = eq === -1 ? '' : piece.slice(eq + 1);
    try {
      const key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
      if (key) out[key] = decodeURIComponent(rawValue.replace(/\+/g, ' '));
    } catch {
      // a malformed escape: ignore this pair
    }
  }
  return out;
}

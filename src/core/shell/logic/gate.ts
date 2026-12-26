// Which kit screens may show before anyone is signed in, and which paths belong to the built-in onboarding.

/** First path segments a kit screen may own while signed out. Everything else needs a session. */
const PUBLIC = new Set(['welcome', 'join', 'link', 'start', 'install', 'aboard']);

function first(path: string): string {
  return path.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? '';
}

export function isPublicPath(path: string): boolean {
  return PUBLIC.has(first(path));
}

/**
 * The path to look up among kit screens for a signed-out visitor: public paths as they are, anything else
 * (Home, a deep link opened after signing out) as '/welcome'.
 */
export function signedOutPath(path: string): string {
  return isPublicPath(path) ? path.split(/[?#]/)[0] : '/welcome';
}

/** '/welcome/adrift' tells in its own words that this phone has left the Raft: no message on top of it. */
export function pageExplainsLeaving(path: string): boolean {
  const [area, page] = path.split(/[?#]/)[0].split('/').filter(Boolean);
  return area === 'welcome' && page === 'adrift';
}

// Switches for demos and the two-phone run; all off in a production build (spec 11.1).
const query = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const fixtures = query?.get('fixtures') === '1';

/** Read once at start, so they survive moving between screens. */
export const dev = {
  /** ?fixtures=1 adds one easy Keystone and window.__otterKeepsakes. */
  fixtures,
  /** ?fixtures=1&reveal=1 opens both chapters at once. */
  reveal: fixtures && query?.get('reveal') === '1',
} as const;

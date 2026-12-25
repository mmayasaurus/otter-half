// Links into the module: what `?tool=` means, where "Done" goes back to, and which parameters travel along. Pure.
const MODULE_ID = /^[a-z]+(?:-[a-z0-9]+)+$/;
const FEATURE_PATH = /^\/f\/([a-z]+(?:-[a-z0-9]+)+)(\/.*|\?.*)?$/;

const asPath = (raw: string): { module: string; path: string } | null => {
  const m = raw.match(FEATURE_PATH);
  if (!m) return null;
  const tail = m[2] ?? '/';
  return { module: m[1], path: tail.startsWith('?') ? `/${tail}` : tail };
};

/** Where "Done" returns to: a module id, or an in-app `/f/<module>…` path. Anything else is null. */
export function parseFrom(raw: string | null | undefined): { module: string; path: string } | null {
  if (!raw) return null;
  if (MODULE_ID.test(raw)) return { module: raw, path: '/' };
  const plain = asPath(raw);
  if (plain) return plain;
  try {
    return asPath(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

/** The parameters every screen passes on, as '' or '?…'. */
export function carry(query: URLSearchParams): string {
  const kept = new URLSearchParams();
  for (const key of ['item', 'from', 'fast']) {
    const v = query.get(key);
    if (v) kept.set(key, v);
  }
  const s = kept.toString();
  return s ? `?${s}` : '';
}

const TOOLS: Record<string, string> = { lantern: '/lantern', raft: '/raft', breath: '/breath', duet: '/breath' };
/** The screen a `?tool=` link opens, with what it carries; null for home. */
export function resolveTool(query: URLSearchParams): string | null {
  const tool = query.get('tool');
  if (!tool || !Object.hasOwn(TOOLS, tool)) return null;
  return TOOLS[tool] + carry(query);
}

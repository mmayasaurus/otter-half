const MODES: readonly string[] = ['live', 'gauntlet', 'practice'];

/** The arcade's deep links (?challenge= ?daily= ?mode=) say which screen; the gauntlet reads its own query again. */
export function deepLink(query: URLSearchParams): string | null {
  for (const kind of ['challenge', 'daily'] as const) {
    const value = query.get(kind)?.trim();
    if (value) return `/gauntlet?${kind}=${encodeURIComponent(value)}`;
  }
  const mode = query.get('mode')?.trim();
  return mode && MODES.includes(mode) ? `/${mode}` : null;
}

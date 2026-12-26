// Was the page itself reloaded on this address? Asked once, when the game's code first runs.

export interface PageLoad { type: string; name: string }

/**
 * The path the page was reloaded on, or null when it was opened in any other way. It comes from the address the
 * document was loaded with, not from the current one: the game's code arrives later, and by then the player may have
 * followed a link from somewhere else in the app.
 */
export function reloadedPath(load: PageLoad | undefined): string | null {
  if (load?.type !== 'reload') return null;
  try {
    return new URL(load.name).pathname;
  } catch {
    return null;
  }
}

export function pageLoad(): PageLoad | undefined {
  const entry = typeof performance === 'undefined' ? undefined : performance.getEntriesByType?.('navigation')[0];
  return entry && 'type' in entry ? { type: String(entry.type), name: entry.name } : undefined;
}

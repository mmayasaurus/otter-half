// Closing a sheet that is a route. The sheet layer of the UI kit has a history entry of its own, so one tap on ✕ asks
// to close twice: once for that entry, once for the route. On a busy phone it can ask a third time, after the Float is
// already back, and an unguarded back() would then leave the Float too.
import { back, link } from '@/core/nav';

const ROUTES = ['/me', '/partner', '/low-tide', '/back', '/pocket'].map((sub) => link('pet-cove', sub));

export function isSheetPath(pathname: string): boolean {
  return ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

let leaving: unknown = {}; // the history entry a step back was last asked from

/** Take one step back, but only from a sheet, and only once per history entry. */
export function closeSheet(): void {
  const entry: unknown = window.history.state;
  if (!isSheetPath(window.location.pathname) || (entry !== null && entry === leaving)) return;
  leaving = entry;
  back();
}

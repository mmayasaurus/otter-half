// The one place this kit asks the goods catalog whether an item id is real. Everything else goes through
// `knownItem`, so the pure files (composer, destinations, seasons, coves) never import the goods kit directly.
//
// Until `pet-goods-kit` exports its CATALOG this predicate accepts every id; `goodsLinks.test.ts` is what proves
// each link against the real catalog.

let catalog: Readonly<Record<string, unknown>> | undefined;

/** Called once by logs.ts when the goods kit is available. */
export function setCatalog(next: Readonly<Record<string, unknown>> | undefined): void {
  catalog = next;
}

/** True when `id` resolves in the goods catalog (or when no catalog has been registered yet). */
export function knownItem(id: string | undefined): id is string {
  if (!id) return false;
  if (!catalog) return true;
  return Object.prototype.hasOwnProperty.call(catalog, id);
}

/** Keeps only the ids that resolve. A link that does not resolve is treated as absent; nothing crashes. */
export function knownItems(ids: readonly string[]): string[] {
  return ids.filter((id) => knownItem(id));
}

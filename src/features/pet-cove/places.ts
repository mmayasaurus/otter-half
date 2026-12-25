// Map visibility (spec 4.5). Pure.
export interface Place { id: string; module: string; name: string; blurb: string; icon: string }
export interface KnownFeature { id: string; status: 'ready' | 'beta' | 'hidden' }

/** Keep a place when it is not this module and its feature is installed and not hidden. Order is the kit's. */
export function visiblePlaces<P extends Place>(places: readonly P[], features: readonly KnownFeature[]): P[] {
  const shown = new Set(features.filter((f) => f.status !== 'hidden').map((f) => f.id));
  return places.filter((p) => p.module !== 'pet-cove' && shown.has(p.module));
}

/** A place wears the "new" dot until I have opened it from the map (own phone only). */
export function isNewPlace(place: Place, seen: Record<string, string> | undefined): boolean {
  return !seen || !seen[place.module];
}

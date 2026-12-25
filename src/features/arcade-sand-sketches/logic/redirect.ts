/** Where a link to the feature's front door really leads, or null for the lobby (spec section 3). */
export function redirectOf(query: URLSearchParams): string | null {
  for (const key of ['challenge', 'daily'] as const) {
    const value = query.get(key);
    if (value) return `/pattern?${key}=${encodeURIComponent(value)}`;
  }
  switch (query.get('mode')) {
    case 'pack': return '/pack';
    case 'together': return '/together';
    case 'split': return '/together?split=1';
    case 'gift': return '/draw';
    case 'pattern10': return '/pattern';
    default: return null;
  }
}

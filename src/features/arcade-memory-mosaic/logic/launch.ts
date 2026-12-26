/** Where a deep link at the lobby really wants to go (spec section 3); null = the lobby itself. */
export function launchPath(q: URLSearchParams): string | null {
  const blob = q.get('blob');
  if (blob) return `/new?blob=${encodeURIComponent(blob)}`;
  const match = q.get('match');
  if (match) return `/p/${encodeURIComponent(match)}`;
  const mode = q.get('mode');
  if (mode === 'new') return '/new';
  if (mode === 'gift') return '/new?gift=1';
  return mode === 'gallery' ? '/gallery' : null;
}

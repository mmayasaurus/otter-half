// The query string of the current screen. The one place that touches wouter, until `useNav()` offers it (already
// asked for in docs/requests/pet-pockets--nav-query.md).
import { useMemo } from 'react';
import { useSearch } from 'wouter';

export function useQuery(): URLSearchParams {
  const search = useSearch();
  return useMemo(() => new URLSearchParams(search), [search]);
}

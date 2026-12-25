// The query string of the current screen. The one place that touches wouter, until `useNav()` offers it
// (the same request as docs/requests/pet-pockets--nav-query.md).
import { useMemo } from 'react';
import { useSearch } from 'wouter';

export function useQuery(): URLSearchParams {
  const search = useSearch();
  return useMemo(() => new URLSearchParams(search), [search]);
}

/** '/item/x?variant=moss' without empty parameters. */
export function withQuery(path: string, params: Record<string, string | undefined>): string {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
  const text = q.toString();
  return text ? `${path}?${text}` : path;
}

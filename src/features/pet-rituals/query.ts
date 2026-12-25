// The query string of the current screen, and the parameters every screen passes on.
import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import { carry } from './logic/params';

export interface Query {
  params: URLSearchParams;
  /** What to append to the next route, '' or '?…'. */
  carried: string;
  /** Shorter waits for the two-phone script; always false in production. */
  fast: boolean;
}
export function useQuery(): Query {
  const { query } = useNav();
  return useMemo(() => ({ params: query, carried: carry(query), fast: import.meta.env.DEV && query.get('fast') === '1' }), [query]);
}

// The only code that reads the location (spec 4.1).
import { useCallback, useMemo } from 'react';
import { useNav } from '@/core/nav';
import { LINK_KEYS, buildTableLink, parseTableRoute } from './route';
import type { TableLink } from './types';

/** Screens this kit has pushed in this page session: tells a match opened from the lobby from a cold deep link. */
let pushed = 0;

export interface TableRoute {
  link: TableLink;
  go(next: Partial<TableLink>, o?: { replace?: boolean }): void;
  back(): void;
}

export function useTableRoute(): TableRoute {
  const nav = useNav();
  const { featureId, full, path, query } = nav;
  const link = useMemo(() => parseTableRoute(featureId ? path : '/', query.toString()), [featureId, path, query]);

  const go = useCallback(
    (next: Partial<TableLink>, o?: { replace?: boolean }) => {
      let to = buildTableLink(next);
      if (!featureId) {
        // a standalone page (the kit's bench): stay on it and keep its own parameters
        const own = [...query].filter(([k]) => !LINK_KEYS.includes(k)).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
        const all = [...own, ...(to.includes('?') ? [to.slice(to.indexOf('?') + 1)] : [])].join('&');
        to = all ? `${full}?${all}` : full;
      }
      if (!o?.replace) pushed += 1;
      nav.go(to, o);
    },
    [nav, featureId, full, query],
  );

  const back = useCallback(() => {
    if (link.kind === 'lobby') {
      nav.back();
    } else if (pushed > 0) {
      pushed -= 1;
      nav.back();
    } else {
      go({ kind: 'lobby' }, { replace: true });
    }
  }, [nav, link.kind, go]);

  return useMemo(() => ({ link, go, back }), [link, go, back]);
}

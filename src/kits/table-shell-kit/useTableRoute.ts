// The only code that reads the location (spec 4.1).
import { useCallback, useEffect, useMemo } from 'react';
import { useNav } from '@/core/nav';
import { LINK_KEYS, buildTableLink, parseTableRoute } from './route';
import type { TableLink } from './types';

/** The kit's screens under this one in the history: tells a match opened from the lobby from a cold deep link. */
let under: TableLink['kind'][] = [];

export interface TableRoute {
  link: TableLink;
  go(next: Partial<TableLink>, o?: { replace?: boolean }): void;
  back(): void;
}

export function useTableRoute(): TableRoute {
  const nav = useNav();
  const { featureId, full, path, query } = nav;
  const link = useMemo(() => parseTableRoute(featureId ? path : '/', query.toString()), [featureId, path, query]);

  useEffect(() => {
    if (link.kind === 'lobby') under = [];
  }, [link.kind]);

  const go = useCallback(
    (next: Partial<TableLink>, o?: { replace?: boolean }) => {
      if (o?.replace && link.kind !== 'lobby' && buildTableLink(next) === '/' && under.at(-1) === 'lobby') {
        under.pop();
        nav.back(); // the lobby is right below: step down to it instead of stacking a second one
        return;
      }
      let to = buildTableLink(next);
      if (!featureId) {
        // a standalone page (the kit's bench): stay on it and keep its own parameters
        const own = [...query].filter(([k]) => !LINK_KEYS.includes(k)).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
        const all = [...own, ...(to.includes('?') ? [to.slice(to.indexOf('?') + 1)] : [])].join('&');
        to = all ? `${full}?${all}` : full;
      }
      if (!o?.replace) under.push(link.kind);
      nav.go(to, o);
    },
    [nav, featureId, full, query, link.kind],
  );

  const back = useCallback(() => {
    if (link.kind === 'lobby') {
      nav.back();
    } else if (under.length > 0) {
      under.pop();
      nav.back();
    } else {
      go({ kind: 'lobby' }, { replace: true });
    }
  }, [nav, link.kind, go]);

  return useMemo(() => ({ link, go, back }), [link, go, back]);
}

// The only code that reads the location (spec 4.1).
import { useCallback, useMemo } from 'react';
import { useNav } from '@/core/nav';
import { LINK_KEYS, buildTableLink, parseTableRoute } from './route';
import type { TableLink } from './types';

/**
 * Which of the kit's screens lies directly under this one, noted on the history entry itself. An entry that anything
 * else opened (an inbox item, a toast, the hub, a cold link) carries no note, whatever was open here before.
 */
const UNDER = 'tableUnder';
type Entry = Record<string, unknown> | null;

const entry = (): Entry => window.history.state as Entry;
const below = (): TableLink['kind'] | undefined => entry()?.[UNDER] as TableLink['kind'] | undefined;
const note = (kind: TableLink['kind'] | undefined): void => {
  if (kind) window.history.replaceState({ ...entry(), [UNDER]: kind }, '', window.location.href);
};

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
      if (o?.replace && link.kind !== 'lobby' && buildTableLink(next) === '/' && below() === 'lobby') {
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
      const under = o?.replace ? below() : link.kind; // a replaced entry keeps what is under it
      nav.go(to, o);
      note(under);
    },
    [nav, featureId, full, query, link.kind],
  );

  const back = useCallback(() => {
    if (link.kind === 'lobby') {
      nav.back();
    } else if (below()) {
      nav.back();
    } else {
      go({ kind: 'lobby' }, { replace: true });
    }
  }, [nav, link.kind, go]);

  return useMemo(() => ({ link, go, back }), [link, go, back]);
}

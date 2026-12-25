// The hub's filter state in the query string. The only file in the kit that reads window.location.
import { useMemo, useSyncExternalStore } from 'react';
import { go } from '@/core/nav';
import { CHIP_ORDER } from './shelves';
import type { FilterChip } from './types';

export interface HubQuery {
  chips: FilterChip[];
  q: string;
  sheet: string | null;
  invite: string | null;
}

export function readQuery(search: string): HubQuery {
  const p = new URLSearchParams(search);
  const asked = (p.get('f') ?? '').split(',');
  // '?minutes=5' is how other screens ask for "something short".
  const minutes = Number(p.get('minutes') ?? NaN);
  const chips = CHIP_ORDER.filter((c) => asked.includes(c) || (c === 'quick' && minutes > 0 && minutes <= 5));
  return { chips, q: (p.get('q') ?? '').slice(0, 80), sheet: p.get('sheet') || null, invite: p.get('invite') || null };
}

/** Canonical: chips in catalog order, nothing for empty values. */
export function writeQuery(q: Partial<HubQuery>): string {
  const parts: string[] = [];
  const chips = CHIP_ORDER.filter((c) => q.chips?.includes(c));
  if (chips.length > 0) parts.push(`f=${chips.join(',')}`);
  if (q.q?.trim()) parts.push(`q=${encodeURIComponent(q.q.trim())}`);
  if (q.sheet) parts.push(`sheet=${encodeURIComponent(q.sheet)}`);
  if (q.sheet && q.invite) parts.push(`invite=${encodeURIComponent(q.invite)}`);
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

// wouter announces its own pushes and replaces as window events of these names.
const EVENTS = ['popstate', 'pushState', 'replaceState'] as const;
function subscribe(fn: () => void): () => void {
  for (const e of EVENTS) window.addEventListener(e, fn);
  return () => {
    for (const e of EVENTS) window.removeEventListener(e, fn);
  };
}
const snapshot = (): string => window.location.search;

/** The current query, and a setter that replaces the address without adding a history entry. */
export function useHubQuery(): [HubQuery, (patch: Partial<HubQuery>) => void] {
  const search = useSyncExternalStore(subscribe, snapshot, () => '');
  return useMemo(() => {
    const set = (patch: Partial<HubQuery>): void => {
      const { pathname, search: live } = window.location;
      const next = writeQuery({ ...readQuery(live), ...patch });
      if (next !== live) go(pathname + next, { replace: true });
    };
    return [readQuery(search), set];
  }, [search]);
}

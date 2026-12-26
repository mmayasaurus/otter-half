// Deep links in, routes out. Pure string work; nothing here touches the browser.
import type { Query } from '../types';

export function parseQuery(search: string): Query {
  const out: Query = {};
  new URLSearchParams(search).forEach((value, key) => {
    if (!(key in out)) out[key] = value;
  });
  return out;
}

/** '/sweep' + { lee: '1' } → '/sweep?lee=1'. Undefined and empty values are left out. */
export function withQuery(path: string, query: Record<string, string | number | undefined>): string {
  const parts = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length === 0 ? path : `${path}${path.includes('?') ? '&' : '?'}${parts.join('&')}`;
}

/**
 * On the address of a tool that was opened from a screen of this module (not by a link): that screen is the entry
 * right underneath, so leaving means stepping back to it. Putting a second copy of it on top instead would make the
 * next Back seem to do nothing.
 */
export const OPENED_HERE: Query = { via: 'here' };

/** What travels with a person from the link that brought them here to the Done screen. Nothing else does. */
export function carry(query: Query): Query {
  const out: Query = {};
  if (query.via === OPENED_HERE.via) out.via = query.via;
  if (query.from) out.from = query.from;
  if (query.item) out.item = query.item;
  if (query.lee === '1') out.lee = '1';
  return out;
}

const MODULE_ID = /^[a-z]+(-[a-z0-9]+)+$/;
const FEATURE_PATH = /^\/f\/([a-z]+(?:-[a-z0-9]+)+)(\/.*|\?.*)?$/;

function asFeaturePath(value: string): { module: string; path: string } | null {
  const m = value.match(FEATURE_PATH);
  if (!m) return null;
  const tail = m[2] || '/';
  return { module: m[1], path: tail.startsWith('?') ? `/${tail}` : tail };
}

/** Where a session came from: a module id or an in-app path below /f/. Anything else is ignored. */
export function parseFrom(raw: string | undefined): { module: string; path: string } | null {
  if (!raw) return null;
  if (MODULE_ID.test(raw)) return { module: raw, path: '/' };
  const plain = asFeaturePath(raw);
  if (plain) return plain;
  try {
    return asFeaturePath(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

/** The nearest offered length; a tie goes to the shorter one. */
export function snapSeconds(wanted: number, options: number[]): number {
  return [...options].sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted) || a - b)[0];
}

export interface RedirectEnv {
  /** Lengths offered for a pattern at my pace, or null when there is no such pattern. */
  lengths(pattern: string): number[] | null;
  lastSeconds(pattern: string): number | undefined;
  lastStops?: 4 | 7;
  hasScape(id: string): boolean;
}

/** A length from a link, else my last one, else the shortest. */
export function pickSeconds(raw: string | undefined, options: number[], last?: number): number {
  const wanted = raw !== undefined && raw.trim() !== '' ? Number(raw) : NaN;
  if (Number.isFinite(wanted)) return snapSeconds(wanted, options);
  return last === undefined ? options[0] : snapSeconds(last, options);
}

export function pickStops(raw: string | undefined, last?: 4 | 7): 4 | 7 {
  if (raw === '4') return 4;
  if (raw === '7') return 7;
  return last ?? 4;
}

/** Where `/?tool=…` leads, or null to stay on the menu. */
export function resolveRedirect(query: Query, env: RedirectEnv): string | null {
  const kept = carry(query);
  switch (query.tool) {
    case 'breath': {
      const lengths = query.pattern ? env.lengths(query.pattern) : null;
      if (!lengths) return withQuery('/breath', { intent: query.intent, ...kept });
      const seconds = pickSeconds(query.seconds, lengths, env.lastSeconds(query.pattern));
      return withQuery('/breath/go', { pattern: query.pattern, seconds, ...kept });
    }
    case 'grounding':
      return withQuery('/sweep', kept);
    case 'release':
      return withQuery('/unknot', { stops: pickStops(query.stops, env.lastStops), ...kept });
    case 'sound':
      return withQuery('/sound', { scape: query.scape && env.hasScape(query.scape) ? query.scape : undefined, ...kept });
    case 'tide':
      return withQuery('/lee/tide', { ...kept, lee: '1' });
    default:
      return null; // the small pauses come with stage 2; anything unknown stays on the menu
  }
}

export type DoneTarget = { to: 'back' } | { to: 'inside'; path: string } | { to: 'module'; module: string; path: string };

/** Where "Done" goes: back to the shelf, back to whoever sent me, or the screen this was opened from. */
export function doneTarget(query: Query, isInstalled: (module: string) => boolean): DoneTarget {
  const { from, item, lee, via } = carry(query);
  if (lee) return via ? { to: 'back' } : { to: 'inside', path: withQuery('/?shelf=lee', { from, item }) };
  const origin = parseFrom(from);
  if (origin && isInstalled(origin.module)) return { to: 'module', ...origin };
  return via ? { to: 'back' } : { to: 'inside', path: '/' };
}

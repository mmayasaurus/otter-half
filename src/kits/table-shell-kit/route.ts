// Deep links of a table game (spec 4.1). Pure: strings in, strings out.
import type { TableMode } from '@/kits/table-core-kit';
import type { TableLink } from './types';

export const STAKE_MAX = 60;
const MODES: readonly TableMode[] = ['partner', 'team', 'solo', 'tabletop'];
const ID = /^[A-Za-z0-9._-]{1,80}$/;
const TAG = /^([a-z]{1,16}):([A-Za-z0-9._-]{1,40})$/;
const TAGS_MAX = 4;

/** Query keys that belong to the shell; everything else in a URL is left alone. */
export const LINK_KEYS: readonly string[] = ['m', 'new', 'mode', 'preset', 'tag', 'series', 'stake', 'rules'];

/** Trims, collapses whitespace, at most 60 characters. */
export function sanitizeStake(raw: string | undefined): string {
  const flat = (raw ?? '').replace(/\s+/g, ' ').trim();
  return [...flat].slice(0, STAKE_MAX).join('').trim();
}

const idOf = (raw: string | null | undefined): string | undefined => (raw && ID.test(raw) ? raw : undefined);

/** Reads a path inside the game ('/', '/m/abc', '/new') and a query string, with or without the question mark. */
export function parseTableRoute(path: string, search: string): TableLink {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const parts = path.split('/').filter(Boolean);
  const link: TableLink = { kind: 'lobby', tags: {} };

  const target = query.get('m') ?? (parts[0] === 'm' ? parts[1] : undefined);
  if (target === 'practice') link.kind = 'practice';
  else if (target === 'tabletop') link.kind = 'tabletop';
  else if (idOf(target)) {
    link.kind = 'match';
    link.matchId = target!;
  } else if (query.get('new') === '1' || parts[0] === 'new') link.kind = 'new';

  const mode = query.get('mode');
  if (mode && (MODES as readonly string[]).includes(mode)) link.mode = mode as TableMode;
  const preset = idOf(query.get('preset'));
  if (preset) link.presetId = preset;
  for (const raw of query.getAll('tag')) {
    const found = TAG.exec(raw);
    if (found && (found[1]! in link.tags || Object.keys(link.tags).length < TAGS_MAX)) link.tags[found[1]!] = found[2]!;
  }
  const series = idOf(query.get('series'));
  if (series) link.seriesId = series;
  const stake = sanitizeStake(query.get('stake') ?? undefined);
  if (stake) link.stake = stake;
  if (query.get('rules') === '1') link.rulesOpen = true;
  return link;
}

/** The sub-path for `link(game, …)` or `nav.open(game, …)`: "/?m=abc", "/?new=1&mode=team&preset=quick", "/". */
export function buildTableLink(l: Partial<TableLink>): string {
  const query: string[] = [];
  const put = (key: string, value: string): void => {
    query.push(`${key}=${encodeURIComponent(value).replace(/%3A/g, ':')}`);
  };
  const kind = l.kind ?? (l.matchId ? 'match' : 'lobby');
  if (kind === 'match' && l.matchId) put('m', l.matchId);
  else if (kind === 'practice' || kind === 'tabletop') put('m', kind);
  else if (kind === 'new') {
    put('new', '1');
    if (l.mode) put('mode', l.mode);
    if (l.presetId) put('preset', l.presetId);
    for (const [k, v] of Object.entries(l.tags ?? {})) put('tag', `${k}:${v}`);
    if (l.seriesId) put('series', l.seriesId);
    const stake = sanitizeStake(l.stake);
    if (stake) put('stake', stake);
  }
  if (l.rulesOpen) put('rules', '1');
  return query.length ? `/?${query.join('&')}` : '/';
}

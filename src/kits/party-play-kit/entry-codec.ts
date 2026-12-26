// Quick-start and Moonpath launch links: a compact, validated blob in the path (spec 4.13). Pure.
import type { DealFilter } from '@/kits/party-deck-kit';
import type { PartyEntry, PartyLaunch } from './types';

export const BLOB_MAX = 900;
const BLOB_RE = /^[A-Za-z0-9_-]{1,900}$/;
const MODE_RE = /^[a-z0-9-]{1,24}$/;
const PLAYLIST_RE = /^[A-Za-z0-9._-]{1,40}$/;
const RETURN_RE = /^\/(?!\/)[A-Za-z0-9._~/%-]*$/;

export function handoffSessionId(l: PartyLaunch): string {
  return `ho.${l.playlistId}.${l.stepIndex}`;
}

export function encodeEntry(e: PartyEntry): string {
  const l = e.launch;
  const compact = {
    m: e.mode ?? l?.mode,
    r: e.rounds ?? l?.rounds,
    pl: l?.playlistId,
    ps: l?.stepIndex,
    ret: l?.returnTo,
    f: e.filter ?? l?.filter,
  };
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(compact))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function parseBlob(blob: string): Record<string, unknown> | null {
  try {
    const binary = atob(blob.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
function isInt(x: unknown, min: number, max: number): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
}
function strings(x: unknown): string[] | undefined {
  const ok = Array.isArray(x) && x.length <= 20 && x.every((s) => typeof s === 'string' && s.length <= 40);
  return ok ? (x as string[]) : undefined;
}

/** Keep only the known, well-formed parts of a filter. Deck Kit matches moods and packs by name, so odd ones match nothing. */
function cleanFilter(raw: Record<string, unknown>): DealFilter | undefined {
  const out: DealFilter = {};
  const d = raw.depth;
  if (Array.isArray(d) && d.length === 2 && isInt(d[0], 1, 4) && isInt(d[1], 1, 4) && d[0] <= d[1]) {
    out.depth = [d[0], d[1]] as DealFilter['depth'];
  }
  const moods = strings(raw.moods);
  if (moods) out.moods = moods as DealFilter['moods'];
  const categories = strings(raw.categories);
  if (categories) out.categories = categories;
  const packs = strings(raw.packs);
  if (packs) out.packs = packs;
  if (raw.minutesMax === 1 || raw.minutesMax === 3 || raw.minutesMax === 10) out.minutesMax = raw.minutesMax;
  if (isRecord(raw.include)) {
    const include: NonNullable<DealFilter['include']> = {};
    for (const k of ['custom', 'ours', 'wildcards', 'saved'] as const) {
      const v = raw.include[k];
      if (typeof v === 'boolean') include[k] = v;
      else if (k === 'custom' && v === 'partner') include.custom = v;
    }
    if (Object.keys(include).length) out.include = include;
  }
  return Object.keys(out).length ? out : undefined;
}

export function decodeEntry(blob: string): PartyEntry | null {
  if (typeof blob !== 'string' || !BLOB_RE.test(blob)) return null;
  const raw = parseBlob(blob);
  if (!raw) return null;
  const { m, r, pl, ps, ret, f } = raw;
  const entry: PartyEntry = {};
  if (m !== undefined) {
    if (typeof m !== 'string' || !MODE_RE.test(m)) return null;
    entry.mode = m;
  }
  if (r !== undefined) {
    if (!isInt(r, 1, 50)) return null;
    entry.rounds = r;
  }
  if (pl !== undefined && (typeof pl !== 'string' || !PLAYLIST_RE.test(pl))) return null;
  if (ps !== undefined && !isInt(ps, 0, 49)) return null;
  if (ret !== undefined && (typeof ret !== 'string' || ret.length > 200 || !RETURN_RE.test(ret))) return null;
  if (f !== undefined) {
    if (!isRecord(f)) return null;
    const filter = cleanFilter(f);
    if (filter) entry.filter = filter;
  }
  if (pl !== undefined && ps !== undefined && ret !== undefined) {
    const launch: PartyLaunch = { playlistId: pl as string, stepIndex: ps as number, returnTo: ret as string };
    if (entry.mode !== undefined) launch.mode = entry.mode;
    if (entry.rounds !== undefined) launch.rounds = entry.rounds;
    if (entry.filter !== undefined) launch.filter = entry.filter;
    entry.launch = launch;
  }
  return entry;
}

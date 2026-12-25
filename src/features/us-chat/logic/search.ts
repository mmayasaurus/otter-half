// Thread search: case- and accent-insensitive, every term required (spec 4.13).
import { SEARCH_CAP, SEARCH_MIN, isUnsent } from '../model';
import type { Labels, Msg } from '../model';
import { previewOf } from './preview';

const MARKS = /\p{M}/gu;

/** Lower-case, NFD, strip combining marks. */
export function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(MARKS, '');
}

/** Normalised text plus, for each normalised UTF-16 unit, the index in the original string it came from. */
function normalizeMapped(s: string): { norm: string; map: number[] } {
  let norm = '';
  const map: number[] = [];
  let i = 0;
  for (const ch of s) {
    const n = normalize(ch);
    for (let k = 0; k < n.length; k++) map.push(i);
    norm += n;
    i += ch.length;
  }
  map.push(s.length);
  return { norm, map };
}

export function termsOf(query: string): string[] {
  return normalize(query).split(/\s+/).filter(Boolean);
}

export function queryReady(query: string): boolean {
  return query.trim().length >= SEARCH_MIN;
}

/** The searchable text of a message: its text plus the sticker, quick-tap or shared-object label. */
export function haystack(msg: Msg, labels: Labels): string {
  const d = msg.d;
  if (isUnsent(d) || d.kind === 'ear') return '';
  const bits: string[] = [];
  if (d.text) bits.push(d.text);
  if (d.kind === 'sticker' && d.sticker) bits.push(labels.sticker(d.sticker) ?? '');
  if (d.kind === 'tap' && d.tap) bits.push(labels.tap(d.tap) ?? '');
  if (d.kind === 'share' && d.share) bits.push(d.share.title);
  return bits.filter(Boolean).join(' · ');
}

export function matches(hay: string, terms: string[]): boolean {
  if (terms.length === 0 || !hay) return false;
  const n = normalize(hay);
  return terms.every((t) => n.includes(t));
}

export interface ExcerptPart { v: string; hit: boolean }

/** The first match with `pad` characters either side, ellipsised, with every term occurrence marked. */
export function excerpt(text: string, terms: string[], pad = 30): ExcerptPart[] {
  const flat = text.replace(/\s+/g, ' ').trim();
  const { norm, map } = normalizeMapped(flat);
  let first = -1;
  let firstLen = 0;
  for (const t of terms) {
    const at = t ? norm.indexOf(t) : -1;
    if (at >= 0 && (first < 0 || at < first)) {
      first = at;
      firstLen = t.length;
    }
  }
  if (first < 0) {
    const head = flat.slice(0, pad * 2);
    return [{ v: head.length < flat.length ? `${head.trimEnd()}…` : head, hit: false }];
  }
  const from = Math.max(0, map[first]! - pad);
  const to = Math.min(flat.length, map[first + firstLen]! + pad);

  // collect hit ranges (original indices) inside the window, merged
  const ranges: Array<[number, number]> = [];
  for (const t of terms) {
    if (!t) continue;
    for (let at = norm.indexOf(t); at >= 0; at = norm.indexOf(t, at + t.length)) {
      const a = map[at]!;
      const b = map[at + t.length]!;
      if (b > from && a < to) ranges.push([Math.max(a, from), Math.min(b, to)]);
    }
  }
  ranges.sort((x, y) => x[0] - y[0]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }

  const out: ExcerptPart[] = [];
  let pos = from;
  const push = (v: string, hit: boolean): void => {
    if (v) out.push({ v, hit });
  };
  if (from > 0) push('…', false);
  for (const [a, b] of merged) {
    push(flat.slice(pos, a), false);
    push(flat.slice(a, b), true);
    pos = b;
  }
  push(flat.slice(pos, to), false);
  if (to < flat.length) push('…', false);
  return out;
}

export interface SearchHit { msg: Msg; parts: ExcerptPart[] }

/** Newest first, capped. `messages` is the thread in ascending id order. */
export function searchThread(messages: Msg[], query: string, labels: Labels, limit = SEARCH_CAP): SearchHit[] {
  if (!queryReady(query)) return [];
  const terms = termsOf(query);
  if (terms.length === 0) return [];
  const out: SearchHit[] = [];
  for (let i = messages.length - 1; i >= 0 && out.length < limit; i--) {
    const msg = messages[i]!;
    const hay = haystack(msg, labels);
    // "photos" finds every photo message, with or without a caption
    const tag = msg.d.kind === 'photo' && !isUnsent(msg.d) ? ' photos' : '';
    if (matches(hay + tag, terms)) out.push({ msg, parts: excerpt(hay || previewOf(msg.d, labels), terms) });
  }
  return out;
}

/** Most recent first, de-duplicated, at most `max`. */
export function pushRecentSearch(list: string[], query: string, max = 5): string[] {
  const q = query.trim();
  if (!q) return list;
  return [q, ...list.filter((x) => normalize(x) !== normalize(q))].slice(0, max);
}

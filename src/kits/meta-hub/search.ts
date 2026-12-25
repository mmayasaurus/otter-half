// Search over titles, keywords, taglines and shelf names, with one-typo tolerance. Pure.
import { byTitle } from './derive';
import { MODEL_LABELS, PILLARS, SHELVES } from './shelves';
import type { HubFeature, SearchHit } from './types';

/** Lower case, no accents, everything outside a-z and 0-9 becomes one space. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** At most six words; a query shorter than two characters counts as empty. */
export function tokensOf(query: string): string[] {
  const clean = normalize(query);
  return clean.length < 2 ? [] : clean.split(' ').slice(0, 6);
}

/** True when a and b differ by at most one insertion, deletion, substitution or swap of neighbours. */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);
}

interface Index {
  title: string;
  titleWords: string[];
  termWords: string[];
  taglineWords: string[];
  placeWords: string[];
  description: string;
}
const cache = new WeakMap<HubFeature, Index>();
const wordsOf = (parts: readonly string[]): string[] => parts.flatMap((p) => normalize(p).split(' ')).filter(Boolean);

function indexOf(f: HubFeature): Index {
  let index = cache.get(f);
  if (!index) {
    index = {
      title: normalize(f.title),
      titleWords: wordsOf([f.title]),
      termWords: wordsOf([...f.searchTerms, ...f.tags]),
      taglineWords: wordsOf([f.tagline]),
      placeWords: wordsOf([SHELVES[f.shelf].label, f.shelf, PILLARS[f.pillar].title, ...f.models.map((m) => MODEL_LABELS[m].label)]),
      description: normalize(f.description),
    };
    cache.set(f, index);
  }
  return index;
}

function scoreToken(x: Index, token: string): number {
  const starts = (w: string): boolean => w.startsWith(token);
  if (x.titleWords.some(starts)) return 100;
  if (x.title.includes(token)) return 70;
  if (x.termWords.some(starts)) return 60;
  if (x.taglineWords.some(starts)) return 40;
  if (x.placeWords.some(starts)) return 30;
  if (token.length >= 4 && [...x.titleWords, ...x.termWords].some((w) => withinOneEdit(token, w))) return 15;
  return x.description.includes(token) ? 10 : 0;
}

/**
 * Best match first; every word of the query has to match something. Ties: pinned by both, then A to Z.
 * Unlisted features answer only to their exact title, hidden ones to nothing.
 */
export function searchFeatures(all: readonly HubFeature[], query: string, ours: readonly string[] = []): SearchHit[] {
  const tokens = tokensOf(query);
  if (tokens.length === 0) return all.filter((m) => m.listed).map((m) => ({ m, score: 0 }));
  const whole = normalize(query);
  const hits: SearchHit[] = [];
  for (const m of all) {
    if (m.hidden) continue;
    const x = indexOf(m);
    if (!m.listed && x.title !== whole) continue;
    const scores = tokens.map((t) => scoreToken(x, t));
    if (scores.every((s) => s > 0)) hits.push({ m, score: scores.reduce((a, b) => a + b, 0) });
  }
  const pinned = (h: SearchHit): number => (ours.includes(h.m.id) ? 0 : 1);
  return hits.sort((a, b) => b.score - a.score || pinned(a) - pinned(b) || byTitle(a.m, b.m));
}

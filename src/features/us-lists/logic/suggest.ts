// Suggestions for the add bar, the Recents row and the staples grid (spec 4.4, 4.6). Pure.
import { addDays } from '@/kits/us-plan-kit';
import { OFTEN_MAX, RECENTS_MAX, SUGGEST_MAX } from '../constants';
import type { BuyDoc, LocalDay, SectionId } from '../types';
import { normOf } from './names';
import { SECTION_META } from './sections';
import type { VocabEntry } from './sections';

export interface HistoryEntry { id: string; data: BuyDoc }
export interface Suggestion { label: string; hint?: string }

/** Number of distinct local days this name was bought on within the last 90 days. */
export function buyDays90(buys: BuyDoc['buys'], today: LocalDay): number {
  if (!buys) return 0;
  const floor = addDays(today, -90);
  let n = 0;
  for (const [d, v] of Object.entries(buys)) if (v && d > floor && d <= today) n++;
  return n;
}

const isBuy = (d: BuyDoc | undefined | null): d is BuyDoc => !!d && d.kind === 'buy' && !!d.title && !!d.norm;

function matchRank(norm: string, prefix: string): number | null {
  if (norm.startsWith(prefix)) return 0;
  if (norm.split(' ').some((w) => w.startsWith(prefix))) return 1;
  if (prefix.length >= 3 && norm.includes(prefix)) return 2;
  return null;
}

/** The prefix as typed is still growing, so match on the raw lower-cased text as well as the normal form. */
function prefixForms(prefix: string): string[] {
  const loose = prefix.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const strict = normOf(prefix);
  return [...new Set([loose, strict].filter(Boolean))];
}

/**
 * Rank suggestions for a typed prefix: our own history before the bundled vocabulary, then by how well it
 * matches, how often we buy it, how recently, then by title. Items already open on the list say so.
 */
export function rankSuggestions(
  prefix: string,
  history: readonly HistoryEntry[],
  vocab: readonly VocabEntry[],
  onList: ReadonlySet<string>,
  today: LocalDay,
  max: number = SUGGEST_MAX,
): Suggestion[] {
  const forms = prefixForms(prefix);
  if (forms.length === 0) return [];
  const rankOf = (norm: string): number | null => {
    let best: number | null = null;
    for (const f of forms) {
      const r = matchRank(norm, f);
      if (r != null && (best == null || r < best)) best = r;
    }
    return best;
  };
  interface Cand { title: string; norm: string; section: SectionId; source: 0 | 1; rank: number; freq: number; lastAt: number }
  const seen = new Set<string>();
  const cands: Cand[] = [];
  for (const h of history) {
    if (!isBuy(h.data) || seen.has(h.data.norm)) continue;
    const rank = rankOf(h.data.norm);
    if (rank == null) continue;
    seen.add(h.data.norm);
    cands.push({ title: h.data.title, norm: h.data.norm, section: h.data.section, source: 0, rank, freq: buyDays90(h.data.buys, today), lastAt: h.data.lastAt ?? 0 });
  }
  for (const v of vocab) {
    if (seen.has(v.norm)) continue;
    const rank = rankOf(v.norm);
    if (rank == null) continue;
    seen.add(v.norm);
    cands.push({ title: v.title, norm: v.norm, section: v.section, source: 1, rank, freq: 0, lastAt: 0 });
  }
  cands.sort((a, b) =>
    a.source - b.source || a.rank - b.rank || b.freq - a.freq || b.lastAt - a.lastAt || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
  return cands.slice(0, max).map((c) => ({
    label: c.title,
    hint: onList.has(c.norm) ? 'on the list' : SECTION_META[c.section]?.label ?? SECTION_META.other.label,
  }));
}

/** Plain-vocabulary suggestions (packing): prefix match on a list of nouns, own titles first. */
export function rankPlain(prefix: string, own: readonly string[], vocab: readonly string[], onList: ReadonlySet<string>, max: number = SUGGEST_MAX): Suggestion[] {
  const forms = prefixForms(prefix);
  if (forms.length === 0) return [];
  const seen = new Set<string>();
  const out: { title: string; norm: string; source: number; rank: number }[] = [];
  const push = (title: string, source: number): void => {
    const norm = normOf(title);
    if (!norm || seen.has(norm)) return;
    let rank: number | null = null;
    for (const f of forms) {
      const r = matchRank(norm, f);
      if (r != null && (rank == null || r < rank)) rank = r;
    }
    if (rank == null) return;
    seen.add(norm);
    out.push({ title, norm, source, rank });
  };
  own.forEach((t) => push(t, 0));
  vocab.forEach((t) => push(t, 1));
  out.sort((a, b) => a.source - b.source || a.rank - b.rank || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
  return out.slice(0, max).map((c) => ({ label: c.title, hint: onList.has(c.norm) ? 'on the list' : undefined }));
}

/** Recents: the most recently bought names that are not currently open on this list. */
export function recents(history: readonly HistoryEntry[], openNorms: ReadonlySet<string>, max: number = RECENTS_MAX): BuyDoc[] {
  return history
    .map((h) => h.data)
    .filter((d): d is BuyDoc => isBuy(d) && typeof d.lastAt === 'number' && !openNorms.has(d.norm))
    .sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0) || (a.title < b.title ? -1 : 1))
    .slice(0, max);
}

/** Staples: starred names by title, then names bought on 3+ days in the last 90, most frequent first. */
export function staples(history: readonly HistoryEntry[], today: LocalDay): { starred: BuyDoc[]; often: BuyDoc[] } {
  const byNorm = new Map<string, BuyDoc>();
  for (const h of history) if (isBuy(h.data) && !byNorm.has(h.data.norm)) byNorm.set(h.data.norm, h.data);
  const all = [...byNorm.values()];
  const starred = all.filter((d) => d.star === true).sort((a, b) => a.title.localeCompare(b.title, 'en'));
  const often = all
    .filter((d) => d.star !== true && buyDays90(d.buys, today) >= 3)
    .sort((a, b) => buyDays90(b.buys, today) - buyDays90(a.buys, today) || (b.lastAt ?? 0) - (a.lastAt ?? 0) || (a.title < b.title ? -1 : 1))
    .slice(0, OFTEN_MAX);
  return { starred, often };
}

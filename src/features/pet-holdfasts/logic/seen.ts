// "Since you were here" (spec 4.8): what grew between the last look and this one. Pure.
import type { StalkView } from './types';

/** Per item: lanterns, canopy, fronds as last shown on my devices. */
export type SeenMark = { l: number; c?: true; f: number };
export type Seen = Record<string, SeenMark>;
export interface Moment { itemId: string; kind: 'canopy' | 'frond' | 'lantern'; count: number }
/** `mine`: I planted it, so it never arrives as news from before my first look */
export type Watched = { itemId: string; mine?: boolean; view: Pick<StalkView, 'lanterns' | 'fronds' | 'stage'> };

const NOTHING: SeenMark = { l: 0, f: 0 };
const markOf = (w: Watched, was: SeenMark = NOTHING): SeenMark => ({
  l: Math.max(was.l, w.view.lanterns), f: Math.max(was.f, w.view.fronds), ...(was.c || w.view.stage === 'canopy' ? { c: true as const } : {}),
});

/**
 * New moments, the biggest first: canopies, then fronds, then lanterns with the newest stalk's first. The very
 * first look of all (`undefined`) tells nothing: a new phone has not missed anything.
 */
export function momentsSince(seen: Seen | undefined, now: readonly Watched[]): Moment[] {
  const out: Moment[] = [];
  for (const w of seen ? now : []) {
    if (w.mine && !seen?.[w.itemId]) continue;
    const was = seen?.[w.itemId] ?? NOTHING;
    if (w.view.stage === 'canopy' && !was.c) out.push({ itemId: w.itemId, kind: 'canopy', count: 1 });
    if (w.view.fronds > was.f) out.push({ itemId: w.itemId, kind: 'frond', count: w.view.fronds - was.f });
    if (w.view.lanterns > was.l) out.push({ itemId: w.itemId, kind: 'lantern', count: w.view.lanterns - was.l });
  }
  const rank = { canopy: 0, frond: 1, lantern: 2 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind] || (a.itemId < b.itemId ? 1 : -1));
}

/** The marks to store, or null when everything on screen has been seen. Marks only ever rise. */
export function seenAfter(seen: Seen | undefined, now: readonly Watched[]): Seen | null {
  let changed = false;
  const next: Seen = { ...seen };
  for (const w of now) {
    const was = seen?.[w.itemId];
    const mark = markOf(w, was);
    // A stalk without a mark gets one even while it is bare: that is what makes its first lantern news.
    if (was && mark.l === was.l && mark.f === was.f && Boolean(mark.c) === Boolean(was.c)) continue;
    next[w.itemId] = mark;
    changed = true;
  }
  return changed ? next : null;
}

/** At most two cards; the rest is folded into one line ("…and 3 more lanterns lit."). */
export function playlist(moments: readonly Moment[]): { cards: Moment[]; rest: { lanterns: number; other: number } } {
  const cards = moments.slice(0, 2);
  const rest = { lanterns: 0, other: 0 };
  for (const c of cards) if (c.kind === 'lantern') rest.lanterns += c.count - 1;
  for (const m of moments.slice(2)) {
    if (m.kind === 'lantern') rest.lanterns += m.count;
    else rest.other += m.count;
  }
  return { cards, rest };
}

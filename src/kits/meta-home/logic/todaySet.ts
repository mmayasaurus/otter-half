// Today's set (spec 4.7): 3 to 5 chips chosen by Pace, spread across pillars, rotating equal-order ties by day.
import type { TodayItem } from '@/core/registry';
import { HOME } from '../config';
import type { DayKey, Pace, Pillar } from '../types';
import { hash32 } from './hash';

export const PILLAR_ORDER: readonly Pillar[] = ['cove', 'together', 'play', 'adventure'];

export interface TodayEntry {
  item: TodayItem;
  pillar: Pillar | null;
}

/**
 * The pillar of a today item: the manifest named by the `/f/<module-id>` segment of its link; failing that the
 * manifest whose id is a prefix of the item id (longest wins); failing that null (fill pass only).
 */
export function pillarOf(
  item: Pick<TodayItem, 'id' | 'link'>,
  manifests: readonly { id: string; category: string }[],
): Pillar | null {
  const asPillar = (c: string | undefined): Pillar | null =>
    c === 'cove' || c === 'together' || c === 'play' || c === 'adventure' ? c : null;
  const m = /^\/f\/([^/?#]+)/.exec(item.link);
  if (m) {
    const hit = manifests.find((f) => f.id === m[1]);
    if (hit) return asPillar(hit.category);
  }
  let best: { id: string; category: string } | undefined;
  for (const f of manifests) {
    const isPrefix = item.id === f.id || item.id.startsWith(`${f.id}.`) || item.id.startsWith(`${f.id}:`);
    if (isPrefix && (!best || f.id.length > best.id.length)) best = f;
  }
  return best ? asPillar(best.category) : null;
}

export function selectTodaySet(input: {
  items: readonly TodayEntry[];
  pace: Pace;
  day: DayKey;
  firstDay: boolean;
}): TodayItem[] {
  const { items, pace, day, firstDay } = input;
  let n: number = HOME.TODAY_COUNT[pace] ?? HOME.TODAY_COUNT.regular;
  if (firstDay) n = Math.min(n, HOME.FIRST_DAY_TODAY_MAX);

  // 2. duplicate ids: keep the lower order
  const byId = new Map<string, TodayEntry>();
  for (const entry of items) {
    const seen = byId.get(entry.item.id);
    if (!seen || entry.item.order < seen.item.order) byId.set(entry.item.id, entry);
  }

  // 3. rank by (order, day hash, id)
  const ranked = [...byId.values()]
    .map((entry) => ({ entry, h: hash32(`${day}|${entry.item.id}`) }))
    .sort(
      (a, b) =>
        a.entry.item.order - b.entry.item.order ||
        a.h - b.h ||
        (a.entry.item.id < b.entry.item.id ? -1 : a.entry.item.id > b.entry.item.id ? 1 : 0),
    );

  const taken = new Set<number>();
  // 4. spread pass: each pillar's best-ranked item
  for (const pillar of PILLAR_ORDER) {
    if (taken.size >= n) break;
    const index = ranked.findIndex((r) => r.entry.pillar === pillar);
    if (index >= 0) taken.add(index);
  }
  // 5. fill pass
  for (let i = 0; i < ranked.length && taken.size < n; i += 1) taken.add(i);

  // 6. taken items in rank order
  return [...taken].sort((a, b) => a - b).map((i) => ranked[i].entry.item);
}

/** A chip counts as complete when it is done or saved for the partner. */
export function isComplete(item: Pick<TodayItem, 'state'>): boolean {
  return item.state === 'done' || item.state === 'saved-for-partner';
}

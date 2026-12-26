// Card stack ordering (spec 4.10). Higher priority sits nearer the top.
import { HOME } from '../config';
import type { DayKey, HomeCard } from '../types';

const clamp = (n: number): number => (Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0);

export function orderCards<C extends HomeCard>(
  cards: readonly C[],
  dismissed: Readonly<Record<string, DayKey>>,
  o: { firstDay: boolean },
): { visible: C[]; more: C[] } {
  // 1. clamp priority; duplicate ids keep the higher priority
  const byId = new Map<string, C>();
  for (const card of cards) {
    const next = { ...card, priority: clamp(card.priority) };
    const seen = byId.get(card.id);
    if (!seen || next.priority > seen.priority) byId.set(card.id, next);
  }
  // 2. dismissed ids go, unless the card is pinned
  const kept = [...byId.values()].filter(
    (c) => c.dismissible === false || !Object.prototype.hasOwnProperty.call(dismissed, c.id),
  );
  // 3. priority descending, id ascending
  kept.sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // 4. at most two pinned cards (the two highest)
  let pinned = 0;
  const list = kept.filter((c) => {
    if (c.dismissible !== false) return true;
    pinned += 1;
    return pinned <= HOME.CARDS_PINNED_MAX;
  });
  // 5. split
  if (o.firstDay) return { visible: list.slice(0, HOME.FIRST_DAY_CARDS), more: [] };
  return {
    visible: list.slice(0, HOME.CARDS_VISIBLE),
    more: list.slice(HOME.CARDS_VISIBLE, HOME.CARDS_VISIBLE + HOME.CARDS_MORE),
  };
}

/** Drop dismissals older than DISMISS_KEEP_DAYS; `dayDiff(a, b)` is whole days from b to a. */
export function pruneDismissed(
  dismissed: Readonly<Record<string, DayKey>>,
  today: DayKey,
  dayDiff: (a: DayKey, b: DayKey) => number,
): { kept: Record<string, DayKey>; dropped: string[] } {
  const kept: Record<string, DayKey> = {};
  const dropped: string[] = [];
  for (const [id, day] of Object.entries(dismissed)) {
    if (dayDiff(today, day) > HOME.DISMISS_KEEP_DAYS) dropped.push(id);
    else kept[id] = day;
  }
  return { kept, dropped };
}

/**
 * Which widgets are mounted at all: something unread first, then recently opened, then registry order (the order the
 * shell promises features in docs/api/shell.md). Returned in registry order, so where a card stands does not change.
 */
export function mountedWidgets(ids: readonly string[], unread: ReadonlySet<string>, recent: readonly string[], max: number): string[] {
  const rank = (id: string): number => {
    const at = recent.indexOf(id);
    return at < 0 ? recent.length : at;
  };
  const ranked = ids.map((id, i) => ({ id, i })).sort(
    (a, b) => Number(unread.has(b.id)) - Number(unread.has(a.id)) || rank(a.id) - rank(b.id) || a.i - b.i,
  );
  return ranked.slice(0, max).sort((a, b) => a.i - b.i).map((x) => x.id);
}

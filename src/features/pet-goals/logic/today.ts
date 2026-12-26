// What is on today's tide. Forage never computes "due" itself: the kit's Today rows say what is due or done, and
// this module only arranges them, adds my other goals to the Whenever shelf, and finds what was set aside.
import type { CareEntry, CareItem, TodayRow } from '@/kits/pet-cove-kit';
import { addDays, diffDays, formatShort, isLocalDay, nextWeekday, weekdayName } from './dates';
import type { LocalDay } from './dates';
import { parseLink } from './launch';

export type PartOfDay = 'morning' | 'afternoon' | 'evening';
export type GroupId = PartOfDay | 'any';

export const GROUP_ORDER: readonly GroupId[] = ['morning', 'afternoon', 'evening', 'any'];
export const GROUP_LABELS: Record<GroupId, string> = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', any: 'Any time' };

/** A care entry can be undone for ten minutes (kit rule). */
export const UNDO_WINDOW_MS = 10 * 60_000;

/** Morning 04:00–11:59, afternoon 12:00–16:59, evening 17:00–03:59. Decides scroll position and copy, never dueness. */
export function partOfDay(hour: number): PartOfDay {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 4 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  return 'evening';
}

/** The fields of a kit Today row this module needs (a full kit `TodayRow` fits). */
export type KitRow = Pick<TodayRow, 'item' | 'done' | 'target' | 'lane'> & Pick<Partial<TodayRow>, 'awaitingMyPaw' | 'partnerDone' | 'doneBy'>;

export interface TodayRowView {
  item: CareItem;
  done: number;
  target: number;
  lane: 'me' | 'us';
  complete: boolean;
  /** my latest entry today for this item can be undone until then */
  canUntickUntil?: number;
  lastEntryId?: string;
  /** opens an exercise in an installed module instead of ticking */
  launchable: boolean;
  /** every entry of mine for it today was the tiny version */
  tiny: boolean;
  /** side-by-side: my partner marked it and I can add my paw */
  awaitingMyPaw?: { entryId: string };
  /** a goal of ours my partner ticked today; present only when they did */
  partnerDone?: true;
}

export interface WheneverRowView {
  item: CareItem;
  doneToday: number;
  /** quiet reason it is not on today's tide: "back Thursday", "done for this week" */
  cue?: string;
  lane: 'me' | 'us';
  canUntickUntil?: number;
  lastEntryId?: string;
  launchable: boolean;
  tiny: boolean;
}

/** v1 has no routines; the shape is fixed so v1.1 can fill it. */
export interface RoutineRowView {
  routineId: string;
  steps: { itemId: string; state: 'done' | 'open' }[];
}

export interface TodayFind {
  entryId: string;
  areaId?: string;
  tiny: boolean;
}

export interface BuildTodayInput {
  /** kit: everything due today or done today (and 'anytime' rows), both lanes */
  rows: readonly KitRow[];
  /** my own care items; archived ones may be included (they only matter for counting today's finds) */
  myItems: readonly CareItem[];
  /** my care entries of today, oldest first */
  myEntriesToday: readonly CareEntry[];
  today: LocalDay;
  /** v1.1; ignored in v1 */
  routines?: readonly unknown[];
  /** my entries of earlier days (about the last month), for the "back Thursday" cues */
  recentEntries?: readonly CareEntry[];
  /** is a module installed? decides whether a launch goal opens its exercise */
  installed?: (moduleId: string) => boolean;
}

export interface TodayView {
  groups: Record<GroupId, TodayRowView[]>;
  /** set aside for today: paused until tomorrow and not done today */
  setAside: CareItem[];
  whenever: WheneverRowView[];
  routines: RoutineRowView[];
  /** my entries today on a care item */
  gathered: number;
  /** one per gathered entry, oldest first, for the catch strip */
  finds: TodayFind[];
  /** at least one row on today's tide, and every one of them complete */
  allDueDone: boolean;
  /** rows on today's tide that are not complete yet */
  openCount: number;
}

/** Every id an item's entries may carry: its own, and the ids it had before a privacy change. */
export function idsOf(item: CareItem): string[] {
  const prev = (item as { prevIds?: unknown }).prevIds;
  return Array.isArray(prev) ? [item.id, ...prev.filter((p): p is string => typeof p === 'string')] : [item.id];
}

/** The entries that belong to an item, in the order given. */
export function entriesFor<E extends Pick<CareEntry, 'refId'>>(item: CareItem, entries: readonly E[]): E[] {
  const ids = new Set(idsOf(item));
  return entries.filter((e) => typeof e.refId === 'string' && ids.has(e.refId));
}

function byAge(a: CareItem, b: CareItem): number {
  return (a.createdAt ?? 0) - (b.createdAt ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function isLaunchable(item: CareItem, installed: ((moduleId: string) => boolean) | undefined): boolean {
  const parsed = parseLink(item.launch);
  return Boolean(parsed && installed?.(parsed.feature));
}

function mineOf(item: CareItem, entriesToday: readonly CareEntry[]): { lastEntryId?: string; canUntickUntil?: number; tiny: boolean; count: number } {
  const mine = entriesFor(item, entriesToday);
  if (mine.length === 0) return { tiny: false, count: 0 };
  const last = mine.reduce((a, b) => (b.at >= a.at ? b : a));
  return { lastEntryId: last.id, canUntickUntil: last.at + UNDO_WINDOW_MS, tiny: mine.every((e) => e.tiny === true), count: mine.length };
}

/** The last day before `today` on which the item was done, from the entries given. */
export function lastDoneDay(item: CareItem, entries: readonly CareEntry[], today: LocalDay): LocalDay | undefined {
  let best: LocalDay | undefined;
  for (const e of entriesFor(item, entries)) if (e.day < today && (!best || e.day > best)) best = e.day;
  return best;
}

/**
 * The quiet cue for one of my goals that is not on today's tide. Undefined when there is nothing useful to say.
 * `lastDone` is the last day before today it was done (needed for "every few days").
 */
export function notDueCue(item: Pick<CareItem, 'schedule'>, today: LocalDay, lastDone?: LocalDay): string | undefined {
  const s = item.schedule;
  const backOn = (day: LocalDay): string | undefined => {
    const off = diffDays(today, day);
    if (off <= 0) return undefined;
    if (off === 1) return 'back tomorrow';
    if (off <= 6) return `back ${weekdayName(day)}`;
    return `back in ${off} days`;
  };
  switch (s.kind) {
    case 'weekdays': {
      const next = nextWeekday(today, s.weekdays ?? []);
      return next ? backOn(next) : undefined;
    }
    case 'times-per-week':
      return 'done for this week';
    case 'every-n-days': {
      const n = Math.max(2, Math.round(s.n ?? 2));
      return lastDone ? backOn(addDays(lastDone, n)) : undefined;
    }
    case 'once':
      return s.date && isLocalDay(s.date) && s.date > today ? `on ${formatShort(s.date, today)}` : undefined;
    default:
      return undefined;
  }
}

/** Is this goal resting beyond tomorrow (listed on the tucked screen, not on Today)? */
export function isResting(item: Pick<CareItem, 'pausedUntil' | 'archivedAt'>, today: LocalDay): boolean {
  return !item.archivedAt && Boolean(item.pausedUntil) && (item.pausedUntil as LocalDay) > addDays(today, 1);
}

/** Is this goal set aside just for today (paused until tomorrow)? */
export function isSetAside(item: Pick<CareItem, 'pausedUntil' | 'archivedAt'>, today: LocalDay): boolean {
  return !item.archivedAt && item.pausedUntil === addDays(today, 1);
}

export function buildToday(input: BuildTodayInput): TodayView {
  const { today, myEntriesToday, installed } = input;
  const recent = input.recentEntries ?? [];
  const groups: TodayView['groups'] = { morning: [], afternoon: [], evening: [], any: [] };
  const whenever: WheneverRowView[] = [];
  const seen = new Set<string>();

  // 1 and 2: the kit's rows. Anything with a real schedule goes to its part-of-day group; 'anytime' to the shelf.
  for (const row of input.rows) {
    const item = row.item;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const mine = mineOf(item, myEntriesToday);
    const launchable = isLaunchable(item, installed);
    if (item.schedule.kind === 'anytime') {
      whenever.push({
        item, doneToday: Math.max(row.done, mine.count), lane: row.lane, lastEntryId: mine.lastEntryId,
        canUntickUntil: mine.canUntickUntil, launchable, tiny: mine.tiny,
      });
      continue;
    }
    const target = Math.max(1, row.target || 1);
    const part = item.schedule.part;
    const group: GroupId = part === 'morning' || part === 'afternoon' || part === 'evening' ? part : 'any';
    groups[group].push({
      item, done: row.done, target, lane: row.lane, complete: row.done >= target, lastEntryId: mine.lastEntryId,
      canUntickUntil: mine.canUntickUntil, launchable, tiny: mine.tiny && mine.count > 0,
      ...(row.awaitingMyPaw ? { awaitingMyPaw: row.awaitingMyPaw } : {}),
      ...(row.lane === 'us' && row.partnerDone ? { partnerDone: true as const } : {}),
    });
  }

  // 3 and 4: my other goals. Set aside for today, on the shelf with a cue, or (resting, finished) nowhere here.
  const setAside: CareItem[] = [];
  const mineActive = input.myItems.filter((i) => !i.archivedAt).sort(byAge);
  const shelfLater: WheneverRowView[] = [];
  for (const item of mineActive) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    if (isResting(item, today)) continue;
    const mine = mineOf(item, myEntriesToday);
    if (isSetAside(item, today) && mine.count === 0) {
      setAside.push(item);
      continue;
    }
    const base = {
      item, doneToday: mine.count, lane: 'me' as const, lastEntryId: mine.lastEntryId, canUntickUntil: mine.canUntickUntil,
      launchable: isLaunchable(item, installed), tiny: mine.tiny && mine.count > 0,
    };
    if (item.schedule.kind === 'anytime') {
      whenever.push(base);
      continue;
    }
    if (item.schedule.kind === 'once') {
      // Not on the tide and not dated ahead: it was done on an earlier day. It is simply finished.
      const ahead = item.schedule.date && isLocalDay(item.schedule.date) && item.schedule.date > today;
      if (!ahead && mine.count === 0) continue;
    }
    shelfLater.push({ ...base, cue: notDueCue(item, today, lastDoneDay(item, recent, today)) });
  }

  for (const id of GROUP_ORDER) {
    groups[id].sort((a, b) => Number(a.complete) - Number(b.complete) || byAge(a.item, b.item));
  }
  whenever.sort((a, b) => byAge(a.item, b.item));
  whenever.push(...shelfLater);

  // Finds: one per entry of mine today that belongs to a care item (archived ones still count for today).
  const areaById = new Map<string, string | undefined>();
  for (const item of [...input.rows.map((r) => r.item), ...input.myItems]) {
    for (const id of idsOf(item)) if (!areaById.has(id)) areaById.set(id, item.areaId);
  }
  const finds: TodayFind[] = [];
  for (const e of [...myEntriesToday].sort((a, b) => a.at - b.at)) {
    if (typeof e.refId !== 'string' || !areaById.has(e.refId)) continue;
    finds.push({ entryId: e.id, areaId: areaById.get(e.refId), tiny: e.tiny === true });
  }

  const tide = GROUP_ORDER.flatMap((id) => groups[id]);
  const openCount = tide.filter((r) => !r.complete).length;
  return {
    groups, setAside, whenever, routines: [], gathered: finds.length, finds,
    allDueDone: tide.length > 0 && openCount === 0, openCount,
  };
}

/** My "just once" goals that were done on an earlier day and can now be tucked away quietly. */
export function finishedOnce(myItems: readonly CareItem[], recentEntries: readonly CareEntry[], today: LocalDay): CareItem[] {
  return myItems.filter(
    (i) => !i.archivedAt && i.schedule.kind === 'once' &&
      ((i.doneOn !== undefined && i.doneOn < today) || lastDoneDay(i, recentEntries, today) !== undefined),
  );
}

/** Goals resting beyond tomorrow, soonest back first. */
export function restingItems(myItems: readonly CareItem[], today: LocalDay): CareItem[] {
  return myItems
    .filter((i) => isResting(i, today))
    .sort((a, b) => ((a.pausedUntil as string) < (b.pausedUntil as string) ? -1 : (a.pausedUntil as string) > (b.pausedUntil as string) ? 1 : byAge(a, b)));
}

/** Tucked-away goals, most recently tucked first. */
export function tuckedItems(myItems: readonly CareItem[]): CareItem[] {
  return myItems.filter((i) => Boolean(i.archivedAt)).sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0) || byAge(a, b));
}

/** How many of my goals count toward the cap (everything not tucked away). */
export function activeCount(myItems: readonly CareItem[]): number {
  return myItems.filter((i) => !i.archivedAt).length;
}

/** The spoken state of a row: "not done yet today", "done", "done, tiny version" or "2 of 3". */
export function rowStateText(row: Pick<TodayRowView, 'done' | 'target' | 'complete' | 'tiny'>): string {
  if (row.target > 1 && !row.complete) return `${row.done} of ${row.target}`;
  if (!row.complete) return 'not done yet today';
  return row.tiny ? 'done, tiny version' : 'done';
}

/** Not today is for my own scheduled goals that are still open. */
export function canSetAside(row: Pick<TodayRowView, 'lane' | 'complete' | 'item'>): boolean {
  return row.lane === 'me' && !row.complete && row.item.schedule.kind !== 'anytime';
}

/** The group to bring into view on first mount: the current part of day if it has rows, else the next one that does. */
export function focusGroup(groups: TodayView['groups'], part: PartOfDay): GroupId | null {
  const order: GroupId[] = part === 'morning' ? ['morning', 'afternoon', 'evening', 'any']
    : part === 'afternoon' ? ['afternoon', 'evening', 'any', 'morning']
    : ['evening', 'any', 'morning', 'afternoon'];
  return order.find((g) => groups[g].length > 0) ?? null;
}

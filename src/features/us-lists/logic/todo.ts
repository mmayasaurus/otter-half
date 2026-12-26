// To-dos, repeats and completion (spec 4.10). Completion ids derive from the cycle, so two phones finishing
// the same occurrence offline produce one completion; the item patch sets an absolute day, so it cannot
// double-advance.
import type { BatchOp, Json } from '@/core/sdk';
import { addDays, cycleKey, diffDays, nextOccurrence } from '@/kits/us-plan-kit';
import { COLL, DONE_WINDOW_DAYS } from '../constants';
import type { DoneDoc, ItemDoc, LocalDay, MemberId } from '../types';
import type { ItemRow } from './itemState';
import { byPos, isOpen } from './itemState';

export type TodoGroup = 'now' | 'soon' | 'whenever' | 'later';
export const TODO_GROUPS: { id: TodoGroup; label: string }[] = [
  { id: 'now', label: 'Now' },
  { id: 'soon', label: 'Soon' },
  { id: 'whenever', label: 'Whenever' },
  { id: 'later', label: 'Later' },
];

export function todoGroupOf(due: LocalDay | null | undefined, today: LocalDay): TodoGroup {
  if (!due) return 'whenever';
  if (due <= today) return 'now';
  return due <= addDays(today, 7) ? 'soon' : 'later';
}

/** By due day, then time (timed before untimed), then position. */
export function byDue(a: ItemRow, b: ItemRow): number {
  const da = a.data.due ?? '';
  const db = b.data.due ?? '';
  if (da !== db) return da < db ? -1 : 1;
  const ta = a.data.time ?? '99:99';
  const tb = b.data.time ?? '99:99';
  if (ta !== tb) return ta < tb ? -1 : 1;
  return byPos(a, b);
}

/** Open to-dos by group: by due day, then time (timed before untimed), then position. */
export function groupTodos(rows: readonly ItemRow[], today: LocalDay): Record<TodoGroup, ItemRow[]> {
  const out: Record<TodoGroup, ItemRow[]> = { now: [], soon: [], whenever: [], later: [] };
  for (const r of rows) if (isOpen(r)) out[todoGroupOf(r.data.due, today)].push(r);
  for (const g of Object.keys(out) as TodoGroup[]) out[g].sort(byDue);
  return out;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function weekdayShort(d: LocalDay): string {
  const [y, m, dd] = d.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()];
}
export function dayMonth(d: LocalDay): string {
  const [, m, dd] = d.split('-').map(Number);
  return `${dd} ${MONTHS[m - 1]}`;
}

/**
 * The due chip. A past day reads "from Tue" (neutral, never a scolding word); the caller styles `past`
 * with the secondary ink colour.
 */
export function dueLabel(due: LocalDay, today: LocalDay): { text: string; past: boolean } {
  const delta = diffDays(due, today);
  if (delta === 0) return { text: 'today', past: false };
  if (delta === 1) return { text: 'tomorrow', past: false };
  if (delta > 1 && delta < 7) return { text: weekdayShort(due), past: false };
  if (delta >= 7) return { text: dayMonth(due), past: false };
  return { text: `from ${delta > -7 ? weekdayShort(due) : dayMonth(due)}`, past: true };
}

export const doneId = (itemId: string, cycle: string): string => `d.${itemId}.${cycle}`;
const laterOf = (a: LocalDay, b: LocalDay): LocalDay => (a > b ? a : b);

/**
 * Give a to-do another day. A repeating one remembers which turn it still is: "bins, Thursday" done on Wednesday is
 * Thursday's turn, and the next one is a week later, not the day after.
 */
export function movePatch(item: Pick<ItemDoc, 'due' | 'repeat' | 'turn'>, due: LocalDay | null): { due: LocalDay | null; turn: LocalDay | null } {
  const turn = item.repeat && due ? item.turn ?? item.due ?? null : null;
  return { due, turn: turn === due ? null : turn };
}

export interface CompletePlan {
  ops: BatchOp[];
  doneId: string;
  cycle: string;
  repeating: boolean;
  /** the next due day of a repeating to-do; null when the series (or a one-off) is finished */
  nextDue: LocalDay | null;
  prevDue: LocalDay | null;
}

/**
 * Plan completing a to-do right now. `existing` is the cached completion of a cycle, if any: one that was undone
 * starts afresh, so whoever did it before the undo is not credited again. A private list keeps its completions
 * private too.
 */
export function planComplete(
  itemId: string, item: ItemDoc, me: MemberId, now: number, today: LocalDay,
  opts: { isPrivate?: boolean; existing?(id: string): DoneDoc | undefined } = {},
): CompletePlan {
  const rule = item.repeat ?? null;
  const prevDue = item.due ?? null;
  const moved = rule ? item.turn ?? null : null;
  const turn = moved ?? prevDue ?? today;
  const cycle = rule ? cycleKey(rule, turn) : 'once';
  const id = doneId(itemId, cycle);
  const nextDue = rule ? nextOccurrence(rule, laterOf(turn, today), today) : null;
  const before = opts.existing?.(id);
  const by: Record<string, Json> = {};
  if (before?.undoneAt != null) for (const m of Object.keys(before.by ?? {})) by[m] = null;
  by[me] = now;
  const done: Json = {
    kind: 'done', listId: item.listId, itemId, title: item.title, day: today, cycle, prevDue, nextDue, turn: moved, by, undoneAt: null,
  };
  const itemPatch: Json = rule && nextDue
    ? { due: nextDue, turn: null, lastDoneAt: now, lastDoneBy: me, dibs: null, flare: null }
    : rule
      ? { done: true, doneAt: now, doneBy: me, lastDoneAt: now, lastDoneBy: me, dibs: null, flare: null }
      : { done: true, doneAt: now, doneBy: me, flare: null };
  return {
    ops: [
      { op: 'merge', coll: COLL.history, id, patch: done, ...(opts.isPrivate && !before ? { opts: { private: true } } : {}) },
      { op: 'merge', coll: COLL.items, id: itemId, patch: itemPatch },
    ],
    doneId: id, cycle, repeating: !!rule, nextDue, prevDue,
  };
}

/**
 * Undo a completion: the completion gets `undoneAt`; a one-off is un-ticked; a repeating to-do goes back to
 * the previous due day only if nobody has moved it since (its due still equals the completion's nextDue).
 */
export function planUndoComplete(doneDocId: string, done: DoneDoc, item: ItemDoc | undefined, now: number): BatchOp[] {
  const ops: BatchOp[] = [{ op: 'merge', coll: COLL.history, id: doneDocId, patch: { undoneAt: now } }];
  if (!item) return ops;
  if (!item.repeat) {
    ops.push({ op: 'merge', coll: COLL.items, id: done.itemId, patch: { done: false, doneAt: null, doneBy: null } });
  } else if (done.nextDue == null) {
    if (item.done) ops.push({ op: 'merge', coll: COLL.items, id: done.itemId, patch: { done: false, doneAt: null, doneBy: null, due: done.prevDue, turn: done.turn ?? null } });
  } else if (item.due === done.nextDue) {
    ops.push({ op: 'merge', coll: COLL.items, id: done.itemId, patch: { due: done.prevDue, turn: done.turn ?? null } });
  }
  return ops;
}

export const isDone = (d: unknown): d is DoneDoc =>
  typeof d === 'object' && d !== null && (d as DoneDoc).kind === 'done' && typeof (d as DoneDoc).itemId === 'string'
  && typeof (d as DoneDoc).by === 'object' && (d as DoneDoc).by !== null;

/** Who did it: the member with the earliest timestamp (ties go to the smaller id, so both phones agree). */
export function doerOf(done: Pick<DoneDoc, 'by'>): { by: MemberId; at: number } | null {
  let best: { by: MemberId; at: number } | null = null;
  for (const [m, at] of Object.entries(done.by ?? {})) {
    if (typeof at !== 'number') continue;
    if (!best || at < best.at || (at === best.at && m < best.by)) best = { by: m, at };
  }
  return best;
}

/** The Done block of a to-do list: live completions of the last 14 days, newest first. */
export function doneBlock(history: readonly { id: string; data: unknown; pending?: boolean }[], listId: string, today: LocalDay): { id: string; data: DoneDoc; pending: boolean }[] {
  const floor = addDays(today, -DONE_WINDOW_DAYS);
  const rows: { id: string; data: DoneDoc; pending: boolean }[] = [];
  for (const h of history) {
    if (!isDone(h.data) || h.data.listId !== listId || h.data.undoneAt != null) continue;
    if (!h.data.day || h.data.day <= floor) continue;
    if (!doerOf(h.data)) continue;
    rows.push({ id: h.id, data: h.data, pending: h.pending === true });
  }
  return rows.sort((a, b) => (doerOf(b.data)?.at ?? 0) - (doerOf(a.data)?.at ?? 0));
}

/** The home Today strip: my (or shared, or unassigned) open to-dos due today or earlier. Never the partner's. */
export function todayStrip(rows: readonly ItemRow[], me: MemberId, today: LocalDay): ItemRow[] {
  return rows
    .filter((r) => isOpen(r) && !!r.data.due && r.data.due <= today && (r.data.who == null || r.data.who === me || r.data.who === 'both'))
    .sort(byDue);
}

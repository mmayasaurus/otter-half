// Housekeeping (spec 4.15): once per device per local day, hard-delete what is long gone. Pure selection.
import { addDays } from '@/kits/us-plan-kit';
import { COLL, DAY_MS, DONE_HISTORY_DAYS, PURGE_DAYS, PURGE_LIMIT, RUN_KEEP_DAYS } from '../constants';
import type { HistoryDoc, ItemDoc, ListDoc, LocalDay, RunDoc } from '../types';
import { itemView } from './itemState';

export interface Stored<T> { id: string; data: T | null | undefined }
export interface PurgeTarget { coll: string; id: string }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
export const validList = (d: unknown): d is ListDoc => isObj(d) && typeof d.kind === 'string' && typeof d.title === 'string' && d.title !== '';

/**
 * Everything this pass should hard-delete, at most 200 documents. Locked or data-less docs are left alone. A removed
 * list goes only once none of its rows are left: rows whose list has vanished could never be found again.
 */
export function selectPurge(
  input: { lists: readonly Stored<ListDoc>[]; items: readonly Stored<ItemDoc>[]; history: readonly Stored<HistoryDoc>[]; runs: readonly Stored<RunDoc>[] },
  now: number,
  today: LocalDay,
  limit: number = PURGE_LIMIT,
): PurgeTarget[] {
  const out: PurgeTarget[] = [];
  const cutoff = now - PURGE_DAYS * DAY_MS;
  const goneLists = new Map<string, PurgeTarget[]>(); // removed list → its rows
  const todoLists = new Set<string>();

  for (const l of input.lists) {
    if (!isObj(l.data)) continue;
    if (!validList(l.data)) out.push({ coll: COLL.lists, id: l.id });
    else if (typeof l.data.deletedAt === 'number' && l.data.deletedAt < cutoff) {
      goneLists.set(l.id, []);
    } else if (l.data.kind === 'todo') todoLists.add(l.id);
  }
  for (const it of input.items) {
    if (!isObj(it.data)) continue;
    const view = itemView(it.data);
    if (!view) {
      out.push({ coll: COLL.items, id: it.id });
      continue;
    }
    const d = it.data;
    const removedLongAgo = view.removed && (d.deletedAt ?? 0) < cutoff;
    const clearedLongAgo = view.cleared && (d.clearedAt ?? 0) < cutoff;
    const doneLongAgo = todoLists.has(d.listId) && d.done === true && !d.repeat && typeof d.doneAt === 'number' && d.doneAt < cutoff;
    const gone = goneLists.get(d.listId);
    if (gone) gone.push({ coll: COLL.items, id: it.id });
    else if (removedLongAgo || clearedLongAgo || doneLongAgo) out.push({ coll: COLL.items, id: it.id });
  }
  // The list comes after its rows, so a pass that runs into the limit leaves it for the next one.
  for (const [id, rows] of goneLists) out.push(...rows, { coll: COLL.lists, id });
  const doneFloor = addDays(today, -DONE_HISTORY_DAYS);
  for (const h of input.history) {
    if (!isObj(h.data)) continue;
    const d = h.data as HistoryDoc;
    if (d.kind === 'done') {
      if (!d.day || d.day < doneFloor) out.push({ coll: COLL.history, id: h.id });
    } else if (d.kind !== 'buy' || !d.title || typeof d.norm !== 'string') {
      out.push({ coll: COLL.history, id: h.id });
    }
  }
  for (const r of input.runs) {
    if (!isObj(r.data)) continue;
    if (typeof r.data.startedAt !== 'number' || typeof r.data.listId !== 'string') out.push({ coll: COLL.runs, id: r.id });
    else if (r.data.startedAt < now - RUN_KEEP_DAYS * DAY_MS) out.push({ coll: COLL.runs, id: r.id });
  }
  return out.slice(0, limit);
}

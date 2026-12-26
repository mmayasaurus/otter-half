// Live views over the module's collections. Every hook reads the same cached arrays, so a screen can use several
// without extra work; derived rows are computed once per change and shared.
import { createContext, use, useEffect, useMemo, useState } from 'react';
import { now, useCollection } from '@/core/sdk';
import type { Doc, Member } from '@/core/sdk';
import { COLL, RUN_MAX_MS } from './constants';
import type { Actions } from './actions';
import { byPos, toItemRows } from './logic/itemState';
import type { ItemRow } from './logic/itemState';
import { validList } from './logic/housekeeping';
import { normOf } from './logic/names';
import { inRun, isActiveRun, isValidRun, recentLanding } from './logic/run';
import { isSectionId } from './logic/sections';
import type { HistoryEntry } from './logic/suggest';
import type { BuyDoc, HistoryDoc, ItemDoc, LocalDay, ListDoc, Row, RunDoc, SectionId, SectionOverrideDoc, TemplateDoc } from './types';

export type ListRowData = Row<ListDoc>;

export interface Lists {
  me: Member;
  partner: Member | null;
  today: LocalDay;
  weekStartsOn: 0 | 1;
  /** text at 150% or more: rows give up their columns so that names stay whole */
  large: boolean;
  act: Actions;
}
export const ListsContext = createContext<Lists | null>(null);
export function useListsApp(): Lists {
  const value = use(ListsContext);
  if (!value) throw new Error('us-lists: this screen needs the ListsProvider');
  return value;
}

/** Derive once per identity of the collection array, whichever component asks first. */
function derived<In extends object, Out>(make: (docs: In) => Out): (docs: In) => Out {
  const cache = new WeakMap<In, Out>();
  return (docs) => {
    let out = cache.get(docs);
    if (out === undefined) cache.set(docs, (out = make(docs)));
    return out;
  };
}

export const listRowsOf = derived((docs: Doc<ListDoc>[]): ListRowData[] =>
  docs
    .filter((d) => validList(d.data))
    .map((d) => ({ id: d.id, data: d.data, pending: d.pending, rev: d.rev, isPrivate: d.private }))
    .sort(byPos));
export const itemRowsOf = derived((docs: Doc<ItemDoc>[]): ItemRow[] => toItemRows(docs));
const byList = derived((rows: ItemRow[]): Map<string, ItemRow[]> => {
  const map = new Map<string, ItemRow[]>();
  for (const r of rows) {
    const bucket = map.get(r.data.listId);
    if (bucket) bucket.push(r);
    else map.set(r.data.listId, [r]);
  }
  return map;
});
export const overridesOf = derived((docs: Doc<SectionOverrideDoc>[]): Map<string, SectionId> => {
  const map = new Map<string, SectionId>();
  for (const d of docs) if (d.data?.title && isSectionId(d.data.section)) map.set(normOf(d.data.title), d.data.section);
  return map;
});

/** Every list that is not removed, in home order (archived ones included; callers split them off). */
export function useLists(): { lists: ListRowData[]; loading: boolean } {
  const { docs, loading } = useCollection<ListDoc>(COLL.lists);
  const lists = useMemo(() => listRowsOf(docs).filter((l) => l.data.deletedAt == null), [docs]);
  return { lists, loading };
}

/** One list, removed or not (the list screen offers to bring a removed one back). */
export function useList(id: string): { list: ListRowData | undefined; loading: boolean } {
  const { docs, loading } = useCollection<ListDoc>(COLL.lists);
  return { list: useMemo(() => listRowsOf(docs).find((l) => l.id === id), [docs, id]), loading };
}

export function useAllItems(): { byList: Map<string, ItemRow[]>; loading: boolean } {
  const { docs, loading } = useCollection<ItemDoc>(COLL.items);
  return { byList: byList(itemRowsOf(docs)), loading };
}

const NONE: ItemRow[] = [];
/** The visible rows of one list, in position order. */
export function useListItems(listId: string): { rows: ItemRow[]; loading: boolean } {
  const { byList: map, loading } = useAllItems();
  const mine = map.get(listId) ?? NONE;
  return { rows: useMemo(() => mine.filter((r) => r.view.visible).sort(byPos), [mine]), loading };
}

/** What a run is about, in position order: still to get, or got since it began, even if the basket was cleared. */
export function useRunRows(listId: string, run: LiveRun | null | undefined): ItemRow[] {
  const { byList: map } = useAllItems();
  const mine = map.get(listId) ?? NONE;
  const data = run?.data;
  return useMemo(() => (data ? mine.filter((r) => inRun(r, data)).sort(byPos) : NONE), [mine, data]);
}

/** Buy history this phone can see for a list: its own first, then (for a private list) what the Raft buys. */
export function useBuys(isPrivate: boolean): HistoryEntry[] {
  const { docs } = useCollection<HistoryDoc>(COLL.history);
  return useMemo(() => {
    const buys = docs.filter((d): d is Doc<BuyDoc> => d.data?.kind === 'buy');
    const own = buys.filter((d) => d.private === isPrivate);
    return isPrivate ? [...own, ...buys.filter((d) => !d.private)] : own;
  }, [docs, isPrivate]);
}

export function useHistory(): Doc<HistoryDoc>[] {
  return useCollection<HistoryDoc>(COLL.history).docs;
}

export function useTemplates(): { templates: { id: string; data: TemplateDoc }[]; loading: boolean } {
  const { docs, loading } = useCollection<TemplateDoc>(COLL.templates);
  const templates = useMemo(
    () => docs.filter((d) => d.data && d.data.deletedAt == null && Array.isArray(d.data.items)).sort((a, b) => b.data.at - a.data.at),
    [docs],
  );
  return { templates, loading };
}

export interface LiveRun { id: string; data: RunDoc }

/** The runs of one list: the active one, and the last landing for the card afterwards. */
export function useRun(list: ListRowData | undefined): { active: LiveRun | null; landed: LiveRun | null; all: LiveRun[] } {
  const { docs } = useCollection<RunDoc>(COLL.runs);
  const listId = list?.id;
  const runId = list?.data.runId ?? undefined;
  const all = useMemo(() => docs.filter((d) => isValidRun(d.data) && d.data.listId === listId), [docs, listId]);
  const run = runId ? all.find((r) => r.id === runId) : undefined;
  // Looks again when the run would lapse, and otherwise only when documents change.
  const t = useNowAt(run && run.data.endedAt == null ? run.data.startedAt + RUN_MAX_MS : undefined);
  return useMemo(() => ({
    active: run && list && isActiveRun(list.data, run.id, run.data, t) ? run : null,
    landed: listId ? recentLanding(all, listId, t) : null,
    all,
  }), [run, list, all, listId, t]);
}

/** now(), refreshed when `at` passes. */
export function useNowAt(at: number | null | undefined): number {
  const [, bump] = useState(0);
  useEffect(() => {
    if (at == null) return;
    const wait = at - now();
    if (wait <= 0) return;
    const timer = setTimeout(() => bump((n) => n + 1), Math.min(wait + 30, 2_000_000_000));
    return () => clearTimeout(timer);
  }, [at]);
  return now();
}

/** Is the page's text blown up to 150% or more (tiles then use one column)? */
export function useLargeText(): boolean {
  const read = (): boolean => parseFloat(getComputedStyle(document.documentElement).fontSize) >= 24;
  const [large, setLarge] = useState(read);
  useEffect(() => {
    const check = (): void => setLarge(read());
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return large;
}

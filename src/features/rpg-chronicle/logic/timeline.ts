// One chapter as a list of sections (spec 4.5). Entries and scene pages come from two places and meet on the run's id.
import type { Facts } from './facts';
import type { ScenePageDoc } from './pages';

export type Filter = 'all' | 'scenes' | 'choices';
export interface EntryRow { k: 'entry'; id: string; at: number; f: Facts; page?: ScenePageDoc; subs: Facts[] }
export interface FoldRow { k: 'fold'; id: string; at: number; rows: EntryRow[] }
export type Row = EntryRow | FoldRow;
export interface Section { id: string; kind: 'before' | 'outing' | 'since'; /** 1 for the first outing. */ n: number; rows: Row[]; scenes: number }

export const PAGE_ROWS = 60;
const FOLD_FROM = 3;
const SCENES = new Set(['run.scene', 'run.tieup']);

export const isScene = (r: EntryRow): boolean => SCENES.has(r.f.kind);
const hasPick = (r: EntryRow): boolean => r.f.pick !== undefined || (r.page?.marks.some((m) => m.k !== 'check') ?? false);
const wanted = (filter: Filter) => (r: EntryRow): boolean => filter === 'all' || (isScene(r) && (filter === 'scenes' || hasPick(r)));

/** A finished page that never got an entry is told like any other scene. */
const fromPage = (p: ScenePageDoc, chapterId: string): Facts => ({
  id: `p-${p.runId}`, at: p.doneAt!, kind: p.pull ? 'run.tieup' : 'run.scene', chapterId, runId: p.runId, fray: false,
  by: p.took.length === 1 ? p.took[0]! : 'both', ...(p.sceneId ? { defId: p.sceneId } : {}),
});

/** The line is written down in the same breath as the knot that tied it: the knot goes first, whichever got the lower id. */
function knotFirst(list: EntryRow[]): EntryRow[] {
  const line = list.findIndex((r) => r.f.kind === 'line.tied');
  const knot = list.findIndex((r) => r.f.kind === 'run.tieup' && r.f.result !== 'withdrew');
  if (line < 0 || knot < line) return list;
  const out = [...list];
  const [tieup] = out.splice(knot, 1);
  out.splice(line, 0, tieup!);
  return out;
}

function fold(rows: EntryRow[]): Row[] {
  const out: Row[] = [];
  for (let i = 0; i < rows.length;) {
    let j = i;
    while (j < rows.length && rows[j]!.f.kind === 'run.untangle') j += 1;
    if (j - i >= FOLD_FROM) out.push({ k: 'fold', id: `f-${rows[i]!.id}`, at: rows[i]!.at, rows: rows.slice(i, j) });
    else out.push(...rows.slice(i, Math.max(j, i + 1)));
    i = Math.max(j, i + 1);
  }
  return out;
}

export function buildTimeline(chapterId: string, entries: readonly Facts[], pages: readonly ScenePageDoc[], filter: Filter = 'all'): Section[] {
  const byRun = new Map(pages.map((p) => [p.runId, p]));
  const sorted = [...entries].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
  const seen = new Set<string>();
  const told = new Set<string>();
  const list: EntryRow[] = [];
  for (const f of sorted) {
    if (f.runId !== undefined) {
      const key = `${f.kind}|${f.runId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (SCENES.has(f.kind)) told.add(f.runId);
    }
    const page = f.runId !== undefined && SCENES.has(f.kind) ? byRun.get(f.runId) : undefined;
    list.push({ k: 'entry', id: f.id, at: f.at, f, subs: [], ...(page ? { page } : {}) });
  }
  for (const p of byRun.values()) {
    if (p.doneAt === undefined || told.has(p.runId)) continue;
    const f = fromPage(p, chapterId);
    list.push({ k: 'entry', id: f.id, at: f.at, f, page: p, subs: [] });
  }
  list.sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));

  const sections: { id: string; kind: Section['kind']; n: number; rows: EntryRow[] }[] = [{ id: 'before', kind: 'before', n: 0, rows: [] }];
  let outings = 0;
  let knot: EntryRow | undefined;
  for (const row of knotFirst(list)) {
    const { kind } = row.f;
    if (kind === 'expedition.set-out') {
      outings += 1;
      sections.push({ id: `o${outings}`, kind: 'outing', n: outings, rows: [] });
    }
    // the line and its star belong to the knot, as long as nobody has gone anywhere in between
    if (knot && (kind === 'line.tied' || kind === 'star.named')) knot.subs.push(row.f);
    else sections.at(-1)!.rows.push(row);
    if (kind === 'run.tieup') knot = row;
    else if (kind.startsWith('run.') || kind === 'expedition.set-out') knot = undefined;
    if (kind === 'line.tied') sections.push({ id: 'since', kind: 'since', n: 0, rows: [] });
  }
  return sections
    .map((s) => {
      const rows = s.rows.filter(wanted(filter));
      return { ...s, rows: fold(rows), scenes: rows.filter(isScene).length };
    })
    .filter((s) => s.rows.length > 0);
}

/** Where a row is: its section, its place in it, and the fold it is in. Sub-lines count as their row. */
export function findRow(sections: readonly Section[], entryId: string): { section: string; index: number; rowId: string; fold?: string } | undefined {
  for (const s of sections) {
    for (const [index, r] of s.rows.entries()) {
      if (r.k === 'fold') {
        if (r.rows.some((x) => x.id === entryId)) return { section: s.id, index, rowId: entryId, fold: r.id };
      } else if (r.id === entryId || r.subs.some((f) => f.id === entryId)) return { section: s.id, index, rowId: r.id };
    }
  }
  return undefined;
}

/** Every scene of the chapter in order, for the links to the one before and the one after. */
export const scenesOf = (sections: readonly Section[]): EntryRow[] =>
  sections.flatMap((s) => s.rows.flatMap((r) => (r.k === 'entry' && isScene(r) ? [r] : [])));

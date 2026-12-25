// The gallery: one shared collection per UTC month (spec 4.11, 5.4).
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { link } from '@/core/nav';
import { db } from '@/core/sdk';
import type { BatchOp, Doc } from '@/core/sdk';
import { deleteDrawing, previewOf } from '@/kits/party-canvas-kit';
import type { Drawing } from '@/kits/party-canvas-kit';
import { giveStamp, heartKeepsake, removeStamp, saveKeepsake } from '@/kits/party-play-kit';
import type { Stamp } from '@/kits/party-play-kit';
import { COLL, ID, THUMB_CHARS } from '../config';
import type { GalleryEntry, MemberId } from '../logic/types';
import { galleryColl } from '../logic/views';
import { capitalised } from '../logic/words';

export interface GalleryRow extends GalleryEntry { id: string; month: string; pending: boolean }

const toRow = (doc: Doc<GalleryEntry>, month: string): GalleryRow => ({ ...doc.data, id: doc.id, month, pending: doc.pending });

export function rowsNow(month: string): GalleryRow[] {
  return db.list<GalleryEntry>(galleryColl(month)).filter((d) => !d.locked && d.data?.v === 1).map((d) => toRow(d, month));
}
export const entryNow = (month: string, id: string): GalleryRow | undefined => {
  const doc = db.get<GalleryEntry>(galleryColl(month), id);
  return doc && !doc.locked ? toRow(doc, month) : undefined;
};

interface MonthsState { loading: boolean; rows: GalleryRow[]; byMonth: Record<string, GalleryRow[]> }

/** A live view over any number of months (the hooks of the SDK take exactly one collection each). */
export function useMonths(months: readonly string[]): MonthsState {
  const key = months.join(' ');
  const store = useMemo(() => {
    const list = key.split(' ').filter(Boolean);
    let seen: { docs: Doc<GalleryEntry>[][]; loading: boolean; state: MonthsState } | null = null;
    return {
      list,
      subscribe(cb: () => void): () => void {
        const offs = list.map((m) => db.subscribe(galleryColl(m), cb));
        return () => offs.forEach((off) => off());
      },
      read(): MonthsState {
        const docs = list.map((m) => db.list<GalleryEntry>(galleryColl(m)));
        const loading = list.some((m) => db.isLoading(galleryColl(m)));
        if (seen && seen.loading === loading && docs.every((d, i) => d === seen!.docs[i])) return seen.state;
        const byMonth = Object.fromEntries(list.map((m) => [m, rowsNow(m).sort((a, b) => b.at - a.at)]));
        seen = { docs, loading, state: { loading, byMonth, rows: Object.values(byMonth).flat().sort((a, b) => b.at - a.at) } };
        return seen.state;
      },
    };
  }, [key]);
  useEffect(() => {
    for (const m of store.list) void db.load(galleryColl(m)).catch(() => undefined);
  }, [store]);
  return useSyncExternalStore(store.subscribe, store.read, store.read);
}

// ---- drawings seen on this phone (for thumbs) -------------------------------------------------------------------

const drawings = new Map<string, Drawing>();
/** Views report the ink they show, so whoever settles the round can add a thumb without loading it again. */
export function rememberDrawing(rid: string, drawing: Drawing): void {
  drawings.delete(rid);
  drawings.set(rid, drawing);
  if (drawings.size > 24) drawings.delete(drawings.keys().next().value!);
}
export const drawingNow = (rid: string): Drawing | undefined => drawings.get(rid);
export function thumbOf(rid: string | undefined): string | undefined {
  const d = rid ? drawings.get(rid) : undefined;
  return d && d.strokes.length ? previewOf(d, THUMB_CHARS) : undefined;
}

// ---- things a partner can do to a doodle ------------------------------------------------------------------------

const merge = (row: GalleryRow, patch: object): Promise<unknown> => db.merge(galleryColl(row.month), row.id, patch);

export const addThumb = (row: GalleryRow, drawing: Drawing): Promise<unknown> => merge(row, { thumb: previewOf(drawing, THUMB_CHARS) });

export async function heartDoodle(row: GalleryRow, me: MemberId, on: boolean, drawing?: Drawing): Promise<void> {
  await merge(row, { hearts: { [me]: on ? true : null } });
  const keepsake = `kd.${row.id}`;
  if (on) {
    await saveKeepsake({
      moduleId: ID, kind: 'doodle', title: Array.from(capitalised(row.word)).slice(0, 60).join(''), by: [row.drawer],
      preview: row.kind === 'clue' ? { text: (row.clue ?? []).join(' · ') }
        : drawing ? { drawing: previewOf(drawing) } : row.thumb ? { drawing: row.thumb } : { text: row.word },
      link: link(ID, `/d/${row.month}/${row.id}`),
    }, { id: keepsake });
  }
  try {
    await heartKeepsake(keepsake, on);
  } catch (e) {
    // somebody took the keepsake off the shelf; the heart on the doodle itself still counts
    if ((e as { code?: string }).code !== 'missing') throw e;
  }
}

/** One stamp per round, from the guesser. The same stamp again takes it back. */
export async function stampDoodle(row: GalleryRow, stamp: Stamp | null): Promise<void> {
  await merge(row, { stamp });
  if (stamp) await giveStamp(row.drawer, stamp, { moduleId: ID, label: row.word, roundKey: row.id });
  else await removeStamp(row.id);
}

/** The match goes in the same write as the entry: a finished round without an entry would be counted again. */
export async function removeDoodle(row: GalleryRow): Promise<void> {
  const ops: BatchOp[] = [{ op: 'del', coll: galleryColl(row.month), id: row.id }];
  await db.load(COLL.matches);
  if (db.get(COLL.matches, row.id)) ops.push({ op: 'del', coll: COLL.matches, id: row.id });
  await db.batch(ops);
  if (row.ink) await deleteDrawing(row.ink.coll, row.ink.id);
}


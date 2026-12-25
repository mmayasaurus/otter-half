// One interface for the strokes of a sheet, two places to keep them: synced documents for a doodle on the board,
// and this phone's own storage for a doodle note that has not been sent (spec 4.7, 4.11).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { del, get, set } from 'idb-keyval';
import { db, now, useCollection, type BatchOp } from '@/core/sdk';
import { inkRows } from './housekeeping';
import type { ClearDoc, InkDoc, InkRow, StrokeDoc } from './types';
import { inkColl } from './wash';

export interface StrokeStore {
  rows: InkRow[];
  loading: boolean;
  put(id: string, doc: StrokeDoc | ClearDoc): void;
  hide(id: string, hidden: boolean): void;
  drop(ids: readonly string[]): void;
}

/** The platform rolls a refused write back and says so; there is nothing for the caller to add. */
export function send(write: Promise<unknown>): void {
  write.catch(() => undefined);
}

export async function dropInk(doodleId: string, ids: readonly string[]): Promise<void> {
  const coll = inkColl(doodleId);
  for (let i = 0; i < ids.length; i += 100) await db.batch(ids.slice(i, i + 100).map((id): BatchOp => ({ op: 'del', coll, id })));
}

/** Doodles whose ink this visit has loaded: the ones worth tidying (4.12). */
export const openedInk = new Set<string>();

export function useInk(doodleId: string): { rows: InkRow[]; loading: boolean } {
  const { docs, loading } = useCollection<InkDoc>(inkColl(doodleId));
  useEffect(() => void openedInk.add(doodleId), [doodleId]);
  return useMemo(() => ({ rows: inkRows(docs), loading }), [docs, loading]);
}

export function useSyncedInk(doodleId: string): StrokeStore {
  const { rows, loading } = useInk(doodleId);
  return useMemo(() => {
    const coll = inkColl(doodleId);
    return {
      rows,
      loading,
      put: (id, doc) => send(db.set(coll, id, doc)),
      hide: (id, hidden) => send(db.merge(coll, id, { h: hidden ? true : null })),
      drop: (ids) => send(dropInk(doodleId, ids)),
    };
  }, [doodleId, rows, loading]);
}

const DRAFT_KEY = 'us-board.draft.gift';
const SAVE_AFTER = 500;
interface Draft {
  strokes: InkRow[];
  caption: string;
  at: number;
}

export interface DraftStore extends StrokeStore {
  caption: string;
  setCaption(text: string): void;
  /** This visit began with ink from an earlier one. */
  restored: boolean;
  reset(): Promise<void>;
}

export function useDraftInk(): DraftStore {
  const [draft, setDraft] = useState<Draft>({ strokes: [], caption: '', at: 0 });
  const [loading, setLoading] = useState(true);
  const [restored, setRestored] = useState(false);
  const latest = useRef(draft);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    const d = latest.current;
    try {
      if (d.strokes.length === 0 && !d.caption.trim()) await del(DRAFT_KEY);
      else await set(DRAFT_KEY, d);
    } catch {
      /* no device storage: the draft lives as long as this screen */
    }
  }, []);

  const change = useCallback(
    (fn: (d: Draft) => Draft) => {
      latest.current = { ...fn(latest.current), at: now() };
      dirty.current = true;
      setDraft(latest.current);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void save(), SAVE_AFTER);
    },
    [save],
  );

  useEffect(() => {
    let live = true;
    get<Draft>(DRAFT_KEY)
      .catch(() => undefined)
      .then((d) => {
        if (!live) return;
        if (d && Array.isArray(d.strokes) && !dirty.current) {
          latest.current = d;
          setDraft(d);
          setRestored(d.strokes.length > 0);
        }
        setLoading(false);
      });
    const flush = (): void => void save();
    window.addEventListener('pagehide', flush);
    return () => {
      live = false;
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [save]);

  return useMemo(
    () => ({
      rows: draft.strokes,
      loading,
      put: (id, doc) => change((d) => ({ ...d, strokes: [...d.strokes, { ...doc, id }] })),
      hide: (id, hidden) =>
        change((d) => ({
          ...d,
          strokes: d.strokes.map((s) => {
            if (s.id !== id) return s;
            const { h: _h, ...rest } = s;
            return (hidden ? { ...rest, h: true } : rest) as InkRow;
          }),
        })),
      drop: (ids) => change((d) => ({ ...d, strokes: d.strokes.filter((s) => !ids.includes(s.id)) })),
      caption: draft.caption,
      setCaption: (caption) => change((d) => ({ ...d, caption })),
      restored,
      reset: async () => {
        change(() => ({ strokes: [], caption: '', at: 0 }));
        setRestored(false);
        await save();
      },
    }),
    [draft, loading, restored, change, save],
  );
}

// The composer's private draft: typed changes show at once and are saved 600 ms later, on leaving and on hiding.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, useDoc } from '@/core/sdk';
import { isUntouched, readDraft } from './logic';
import { DRAFTS, LIMITS, type BottleDraft } from './model';
import { deleteDraft, quietly, writeDraft } from './store';

type Patch = { [K in keyof BottleDraft]?: BottleDraft[K] | null };
const leaving = new Map<string, ReturnType<typeof setTimeout>>();

export interface DraftHandle {
  /** undefined while loading and when there is no such draft */
  draft: BottleDraft | undefined;
  loading: boolean;
  save(patch: Patch): void;
  flush(): Promise<void>;
}
export function useDraft(id: string): DraftHandle {
  const { data, loading } = useDoc<BottleDraft>(DRAFTS, id);
  const [edits, setEdits] = useState<Patch>({});
  const live = useRef<Patch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(async (): Promise<void> => {
    clearTimeout(timer.current);
    const patch = live.current;
    if (!Object.keys(patch).length) return;
    await writeDraft(id, patch);
    // Forget only what was written: something newer may have been typed meanwhile.
    const rest = Object.fromEntries(Object.entries(live.current).filter(([k, v]) => patch[k as keyof Patch] !== v)) as Patch;
    live.current = rest;
    setEdits(rest);
  }, [id]);

  const save = useCallback((patch: Patch): void => {
    live.current = { ...live.current, ...patch };
    setEdits(live.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => quietly(flush()), LIMITS.autosaveMs);
  }, [flush]);

  useEffect(() => {
    clearTimeout(leaving.get(id));
    leaving.delete(id);
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') quietly(flush());
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      quietly(flush());
      // Leaving a blank sheet throws it away. Deferred, because React may mount the screen again at once.
      leaving.set(id, setTimeout(() => {
        leaving.delete(id);
        const doc = db.get<BottleDraft>(DRAFTS, id);
        if (doc?.data && isUntouched(readDraft(doc.data))) quietly(deleteDraft(id));
      }, 60));
    };
  }, [id, flush]);

  const draft = useMemo(() => (data ? readDraft({ ...data, ...edits } as BottleDraft) : undefined), [data, edits]);
  return { draft, loading, save, flush };
}

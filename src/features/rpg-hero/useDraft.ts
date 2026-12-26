import { useCallback, useEffect, useRef, useState } from 'react';
import { db, newId, now, useDoc, type Member } from '@/core/sdk';
import type { ContentIndex } from '@/kits/rpg-engine';
import { DRAFTS, newDraft, readDraft, withSuggestion, type HeroDraft } from './draft';

const QUIET_MS = 500;

export interface DraftHandle {
  /** Undefined while the stored one is being read. */
  draft: HeroDraft | undefined;
  /** Changes some fields; the Trait suggestion follows the Origin and Calling by itself. */
  change(next: Partial<HeroDraft>): void;
  flush(): void;
  startOver(): void;
}

/** My own half-made Tender: kept in memory, written after half a second of quiet, private to me. */
export function useDraft(me: Member, c: ContentIndex): DraftHandle {
  const { data, loading } = useDoc<HeroDraft>(DRAFTS, me.id);
  const [draft, setDraft] = useState<HeroDraft>();
  const latest = useRef<HeroDraft>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback(() => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    if (latest.current) void db.set(DRAFTS, me.id, latest.current, { private: true }).catch(() => undefined);
  }, [me.id]);
  const put = useCallback((next: HeroDraft) => {
    latest.current = next;
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, QUIET_MS);
  }, [flush]);

  // read once; from then on this screen is the only writer
  useEffect(() => {
    if (loading || latest.current) return;
    const stored = readDraft(data);
    if (stored) {
      latest.current = stored;
      setDraft(stored);
    } else put(newDraft(me, newId(), now()));
  }, [data, loading, me, put]);

  useEffect(() => {
    const hide = (): void => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hide);
      flush();
    };
  }, [flush]);

  const change = useCallback((next: Partial<HeroDraft>) => {
    if (!latest.current) return;
    const merged = { ...latest.current, ...next, updatedAt: now() };
    const leans = 'origin' in next || 'calling' in next || 'lean' in next || 'traitsTouched' in next;
    put(leans ? withSuggestion(merged, c) : merged);
    if ('step' in next) flush();
  }, [c, flush, put]);
  const startOver = useCallback(() => { put(newDraft(me, newId(), now())); }, [me, put]);

  return { draft, change, flush, startOver };
}

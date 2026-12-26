// The paper on the writing desk: private, saved as you type, gone once the note has left (spec 3.2).
import { useCallback, useEffect, useRef, useState } from 'react';
import { db, now, useDoc } from '@/core/sdk';
import { COLL } from './rules';
import type { DraftDoc } from './types';

const SAVE_AFTER_MS = 800;
export type Draft = Omit<DraftDoc, 'v' | 'at'>;
const EMPTY: Draft = { text: '' };

export const draftId = (meId: string, replyTo?: string): string => (replyTo ? `${meId}.b.${replyTo}` : meId);
export const saveDraft = (id: string, draft: Draft): Promise<unknown> =>
  db.set<DraftDoc>(COLL.drafts, id, { ...clean(draft), v: 1, at: now() }, { private: true });
export const hasDraft = async (id: string): Promise<boolean> => {
  await db.load(COLL.drafts);
  return (db.get<DraftDoc>(COLL.drafts, id)?.data.text.trim() ?? '') !== '';
};

/** Stored documents take no `undefined`. */
const clean = (draft: Draft): Draft => Object.fromEntries(Object.entries(draft).filter(([, v]) => v !== undefined)) as Draft;
const isEmpty = (d: Draft): boolean => !d.text.trim() && !d.title && !d.hint;

export interface DraftHandle {
  loading: boolean;
  draft: Draft;
  change(patch: Partial<Draft>): void;
  /** Forget it and never write again until something changes. */
  discard(): void;
}

export function useDraft(id: string): DraftHandle {
  const { data, loading } = useDoc<DraftDoc>(COLL.drafts, id);
  const [local, setLocal] = useState<Draft | null>(null);
  const pending = useRef<Draft | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef<Draft>(EMPTY);

  const draft = local ?? data ?? EMPTY;
  useEffect(() => {
    latest.current = draft;
  });

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    if (!isEmpty(next)) void saveDraft(id, next);
    else if (db.get(COLL.drafts, id)) void db.del(COLL.drafts, id);
  }, [id]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  const change = useCallback((patch: Partial<Draft>) => {
    const { text, seal, start, title, hint, swap } = { ...latest.current, ...patch };
    const next: Draft = { text, seal, start, title, hint, swap };
    latest.current = next;
    pending.current = next;
    setLocal(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_AFTER_MS);
  }, [flush]);

  const discard = useCallback(() => {
    clearTimeout(timer.current);
    pending.current = null;
    latest.current = EMPTY;
    setLocal(EMPTY);
    if (db.get(COLL.drafts, id)) void db.del(COLL.drafts, id);
  }, [id]);

  return { loading: loading && local === null, draft, change, discard };
}

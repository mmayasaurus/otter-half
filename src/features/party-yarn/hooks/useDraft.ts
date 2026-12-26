// What I am writing, kept in a private document so it survives leaving the screen and changing phones (spec 4.5).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMe } from '@/core/sdk';
import { DRAFT_SAVE_MS } from '../config';
import { saveDraft, useDraftDoc } from '../data';
import type { Claim } from '../logic/types';

export interface DraftState {
  loading: boolean;
  text: string;
  claim: Claim | undefined;
  setText(text: string): void;
  setClaim(claim: Claim | undefined): void;
  /** Stop saving: the line is on its way. */
  release(): void;
}

export function useDraft(matchId: string, t: number): DraftState {
  const me = useMe();
  const { loading, draft } = useDraftDoc(matchId, me.id);
  const saved = draft && draft.t === t ? draft : undefined;
  const [local, setLocal] = useState<{ text: string; claim: Claim | undefined } | null>(null);
  const value = local ?? { text: saved?.text ?? '', claim: saved?.claim };
  const pending = useRef<{ text: string; claim: Claim | undefined } | null>(null);

  const flush = useCallback(() => {
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    void saveDraft(matchId, me.id, { t, text: next.text, ...(next.claim ? { claim: next.claim } : {}) })
      .catch((err: unknown) => console.warn('[party-yarn] the draft was not kept', err));
  }, [matchId, me.id, t]);

  useEffect(() => {
    if (!local || !pending.current) return undefined;
    const timer = setTimeout(flush, DRAFT_SAVE_MS);
    return () => clearTimeout(timer);
  }, [local, flush]);
  useEffect(() => flush, [flush]);

  const change = (patch: Partial<{ text: string; claim: Claim | undefined }>): void => {
    const next = { ...value, ...patch };
    pending.current = next;
    setLocal(next);
  };
  return {
    loading: loading && !local, ...value,
    setText: (text) => change({ text }),
    setClaim: (claim) => change({ claim }),
    release: () => { pending.current = null; },
  };
}

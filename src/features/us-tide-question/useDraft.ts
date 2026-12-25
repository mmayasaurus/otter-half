// Tide Question — the answer being written: what is on screen at once, and a private synced copy 600 ms later.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnswerValue } from '@/kits/us-prompt-kit';
import { answerText, isBlank } from './logic';
import { DRAFT_DEBOUNCE_MS, FEATURE } from './model';
import type { LocalDay } from './model';
import { writeDraft } from './store';
import { useTide } from './tide';

export interface Draft {
  value: AnswerValue | undefined;
  teaser: string;
  setValue(v: AnswerValue | undefined): void;
  setTeaser(t: string): void;
  /** words written for a question that has since been swapped away */
  stale: string | null;
  /** done with them; `next` is the answer they were moved into, if they were */
  dropStale(next?: AnswerValue): void;
  /** forget unsaved typing (it has just been sealed) */
  settle(): void;
}

interface Local { key: string; value: AnswerValue | undefined; teaser: string }

export function useDraft(dayId: LocalDay, promptId: string): Draft {
  const { drafts, me } = useTide();
  const saved = drafts.get(dayId);
  const key = `${dayId}/${promptId}`;
  const [local, setLocal] = useState<Local | null>(null);
  const [staleKept, setStaleKept] = useState<{ key: string; text: string } | null>(null);
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; run(): void } | null>(null);

  const mine = saved && saved.promptId === promptId ? saved : undefined;
  const editing = local?.key === key ? local : null;
  const value = editing ? editing.value : mine?.value ?? undefined;
  const teaser = editing ? editing.teaser : mine?.teaser ?? '';

  // The old words must survive the first keystroke of the new answer, which overwrites the stored draft.
  const old = saved && saved.promptId && saved.promptId !== promptId ? answerText(saved.value) : '';
  useEffect(() => {
    if (old) setStaleKept({ key, text: old });
  }, [old, key]);
  const stale = staleKept?.key === key && staleKept.text ? staleKept.text : null;

  const flush = useCallback(() => {
    const job = waiting.current;
    if (!job) return;
    clearTimeout(job.timer);
    waiting.current = null;
    job.run();
  }, []);
  useEffect(() => {
    const hide = (): void => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush, key]);

  const change = useCallback((next: Local) => {
    setLocal(next);
    if (waiting.current) clearTimeout(waiting.current.timer);
    const run = (): void => {
      waiting.current = null;
      writeDraft(dayId, me.id, { promptId, value: isBlank(next.value) ? null : next.value, teaser: next.teaser || null })
        .catch((e: unknown) => console.error(`[${FEATURE}] saving a draft failed`, e));
    };
    waiting.current = { run, timer: setTimeout(run, DRAFT_DEBOUNCE_MS) };
  }, [dayId, promptId, me.id]);

  return useMemo(() => ({
    value, teaser, stale,
    setValue: (v) => change({ key, value: v, teaser }),
    setTeaser: (t) => change({ key, value, teaser: t }),
    dropStale: (next) => {
      setStaleKept(null);
      if (old || next) change({ key, value: next ?? value, teaser });
    },
    settle: () => {
      if (waiting.current) clearTimeout(waiting.current.timer);
      waiting.current = null;
      setLocal(null);
      setStaleKept(null);
    },
  }), [value, teaser, stale, old, change, key]);
}

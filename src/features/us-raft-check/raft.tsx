// Everything the screens share, read once in the feature root: who we are, the checks with their halves, my
// draft and preferences, and a slow clock for the things that change by themselves.
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { now as serverNow, useCollection } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { useUs } from '@/kits/us-common-kit';
import type { UsContext } from '@/kits/us-common-kit';
import { usePrivateDraft, useSealedPairs } from '@/kits/us-seal-kit';
import { emptyDraft } from './logic/half';
import { byNewest } from './logic/ids';
import { notchesOf } from './logic/state';
import { DRAFTS, HALVES, PREFS, SESSIONS, SET_PREFS } from './model';
import type { Check, CheckDoc, Draft, HalfBody, Pairs, Prefs, Week } from './types';

export interface Raft extends UsContext {
  week: Week;
  /** Server time, refreshed every 20 seconds and whenever the app comes back to the front. */
  now: number;
  /** newest first, removed ones included */
  checks: Check[];
  pairs: Pairs;
  /** false only until this phone has read what it already has */
  loaded: boolean;
  notches: string[];
  prefs: Prefs;
  setPrefs(patch: Partial<Prefs>): void;
  draft: Draft | null;
  /** Changes the draft (a fresh one if there is none) and saves it privately. */
  editDraft(change: (d: Draft) => Draft): void;
  setDraft(next: Draft | null): void;
  partnerName: string;
}

const RaftContext = createContext<Raft | null>(null);

export function useRaft(): Raft {
  const raft = use(RaftContext);
  if (!raft) throw new Error('useRaft() outside <RaftProvider>');
  return raft;
}

function useClock(everyMs: number): number {
  const [at, setAt] = useState(() => serverNow());
  useEffect(() => {
    const tick = (): void => setAt(serverNow());
    const timer = setInterval(tick, everyMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [everyMs]);
  return at;
}

/** My one draft. What I type shows at once; the copy from my other phone wins only when it is newer. */
function useDraft(): Pick<Raft, 'draft' | 'editDraft' | 'setDraft'> & { loading: boolean } {
  const { draft: saved, save, clear } = usePrivateDraft<Draft>(DRAFTS, 'half');
  const { loading } = useCollection(DRAFTS);
  const [local, setLocal] = useState<{ draft: Draft | null; at: number } | null>(null);
  const draft = local && (!saved || local.at >= saved.at) ? local.draft : saved ?? null;
  const latest = useRef(draft);
  useEffect(() => {
    latest.current = draft;
  }, [draft]);
  const setDraft = useCallback((next: Draft | null) => {
    const at = serverNow();
    const stamped = next && { ...next, at };
    latest.current = stamped;
    setLocal({ draft: stamped, at });
    if (stamped) save(stamped);
    else clear();
  }, [save, clear]);
  const editDraft = useCallback((change: (d: Draft) => Draft) => setDraft(change(latest.current ?? emptyDraft('quick', serverNow()))), [setDraft]);
  return { draft, editDraft, setDraft, loading };
}

export function RaftProvider({ children }: { children: ReactNode }): ReactElement {
  const us = useUs();
  const now = useClock(20_000);
  const sessions = useCollection<CheckDoc>(SESSIONS);
  const halvesLoading = useCollection(HALVES).loading; // the flag only: the halves themselves come from the kit
  const sealed = useSealedPairs<HalfBody>(HALVES);
  const { loading: draftLoading, draft, editDraft, setDraft } = useDraft();
  const [stored, store] = useMySetting<Partial<Prefs>>(SET_PREFS, {});

  const checks = useMemo(() => sessions.docs.filter((d) => d.data).map((d): Check => ({ id: d.id, data: d.data })).sort(byNewest), [sessions.docs]);
  const pairs = useMemo<Pairs>(() => new Map(sealed.map((p) => [p.pairId, p.state])), [sealed]);
  const notches = useMemo(() => notchesOf(checks, pairs), [checks, pairs]);
  const prefs = useMemo<Prefs>(() => ({ ...PREFS, ...stored }), [stored]);
  const setPrefs = useCallback((patch: Partial<Prefs>) => void store({ ...stored, ...patch }), [store, stored]);
  const loaded = !sessions.loading && !halvesLoading && !draftLoading;
  const week = day.weekKey(us.today);

  const raft = useMemo<Raft>(
    () => ({ ...us, week, now, checks, pairs, loaded, notches, prefs, setPrefs, draft, editDraft, setDraft, partnerName: us.partner?.name ?? 'your partner' }),
    [us, week, now, checks, pairs, loaded, notches, prefs, setPrefs, draft, editDraft, setDraft],
  );
  return <RaftContext value={raft}>{children}</RaftContext>;
}

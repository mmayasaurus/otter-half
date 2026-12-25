// The found list of a ring, wherever it is kept: shared documents (daily and made-for-you) or this phone (replays).
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { now, useCollection, useConnection } from '@/core/sdk';
import { foundColl } from '../config';
import { addPending, readPending, stillWaiting } from '../logic/pending';
import { legalFinds } from '../logic/score';
import type { DayKey, FoundDoc, ReplayState } from '../types';
import { claims } from './claims';
import type { ClaimOutcome } from './claims';
import { dropLocal, readLocal, writeLocal } from './local';
import { warn } from './report';

const RETRY_MS = 6000;

export interface FoundStore {
  /** confirmed and legal, oldest first */
  finds: readonly FoundDoc[];
  /** mine, accepted here, not confirmed yet */
  pending: readonly FoundDoc[];
  loading: boolean;
  add(find: FoundDoc): Promise<ClaimOutcome>;
}

export function useSharedFound(ringKey: string, letters: string | null): FoundStore {
  const { docs, loading } = useCollection<FoundDoc>(foundColl(ringKey));
  const waiting = useSyncExternalStore(claims.subscribe, () => claims.pending(ringKey), () => claims.pending(ringKey));
  useEffect(() => void claims.load(ringKey), [ringKey]);
  const finds = useMemo(() => (letters ? legalFinds(docs.filter((d) => !d.pending).map((d) => d.data), letters) : []), [docs, letters]);
  const pending = useMemo(() => stillWaiting(waiting, new Set(finds.map((f) => f.w))), [waiting, finds]);
  const add = useCallback((find: FoundDoc) => claims.add(ringKey, find), [ringKey]);
  // A weak signal can lose a claim without the connection ever counting as gone: keep asking while words wait.
  const { online } = useConnection();
  const anyWaiting = pending.length > 0;
  useEffect(() => {
    if (!online || !anyWaiting) return;
    const timer = setInterval(() => void claims.flush().catch(warn('waiting words were not sent')), RETRY_MS);
    return () => clearInterval(timer);
  }, [online, anyWaiting]);
  return useMemo(() => ({ finds, pending, loading, add }), [finds, pending, loading, add]);
}

export interface ReplayStore extends FoundStore {
  shown: boolean;
  showLeft(): void;
  startOver(): void;
}

const NO_PENDING: readonly FoundDoc[] = [];

/** A private practice round: nothing leaves this phone. */
export function useReplayFound(dayKey: DayKey, letters: string | null): ReplayStore {
  const [state, setState] = useState<{ dayKey: DayKey; value: ReplayState } | null>(null);
  useEffect(() => {
    let alive = true;
    void readLocal<ReplayState>('replay', dayKey).then((saved) => {
      if (!alive) return;
      setState({ dayKey, value: { words: readPending(saved?.words), startedAt: saved?.startedAt ?? now(), shown: saved?.shown === true } });
    });
    return () => {
      alive = false;
    };
  }, [dayKey]);
  const value = state?.dayKey === dayKey ? state.value : null;
  const save = useCallback(
    (change: (old: ReplayState) => ReplayState) => {
      setState((old) => {
        const next = change(old?.dayKey === dayKey ? old.value : { words: [], startedAt: now(), shown: false });
        void (next.words.length || next.shown ? writeLocal('replay', dayKey, next) : dropLocal('replay', dayKey));
        return { dayKey, value: next };
      });
    },
    [dayKey],
  );
  const add = useCallback(
    async (find: FoundDoc): Promise<ClaimOutcome> => {
      save((old) => ({ ...old, words: addPending(old.words, find) }));
      return 'confirmed';
    },
    [save],
  );
  const showLeft = useCallback(() => save((old) => ({ ...old, shown: true })), [save]);
  const startOver = useCallback(() => save(() => ({ words: [], startedAt: now(), shown: false })), [save]);
  const finds = useMemo(() => (value && letters ? legalFinds(value.words, letters) : []), [value, letters]);
  return useMemo(
    () => ({ finds, pending: NO_PENDING, loading: value === null, add, shown: value?.shown === true, showLeft, startOver }),
    [finds, value, add, showLeft, startOver],
  );
}

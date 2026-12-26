// My half of a shared round, whatever the game: the clock is my run document, the work is a draft on this phone, and at
// the end both become one sealed entry. A reload, a dead battery or a second phone must all come out right.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { now } from '@/core/sdk';
import { useSealedRound, type GhostRun, type JsonLike } from '@/kits/word-duo-kit';
import { ID, LOCAL, SUBMIT_GRACE_MS } from '../config';
import type { RunDoc } from '../logic/types';
import { resultPath } from '../logic/views';
import { readLocal, writeLocal } from './local';
import { revealNotice, sealRun, startRun, type RoundRef } from './rounds';
import { useArrive } from './useArrive';

export interface Settled<R> {
  entry: R;
  ghost: GhostRun | null;
}

export interface HalfOptions<R, D> {
  ref: RoundRef;
  run: RunDoc | undefined;
  /** Reads a stored draft; null when there is none or it is damaged. */
  read(value: unknown): D | null;
  /** Turns a draft whose time has passed into the entry it would have been. */
  settle(draft: D, run: RunDoc): Settled<R>;
  /** The work is finished although time is left: the app closed before it could be sealed. */
  isDone?(draft: D): boolean;
}

export interface Half<D, R> {
  /** `lost`: my time is up and this phone knows nothing of what I found. */
  phase: 'loading' | 'before' | 'running' | 'lost' | 'failed';
  draft: D | null;
  begin(way: RunDoc['way'], startedAt: number, seconds: number, empty: D): void;
  keep(draft: D): void;
  /** The round is over: seals it and moves on to the result. */
  seal(half: Settled<R>): Promise<void>;
  /** The same without a round on screen: after `lost`. */
  close(half: Settled<R>): void;
  /** After `failed`. */
  retry(): void;
}

export function useHalf<R extends JsonLike, D>({ ref, run, read, settle, isDone }: HalfOptions<R, D>): Half<D, R> {
  const { roundId, round } = ref;
  const arrive = useArrive();
  const { round: sealed, submit } = useSealedRound<R>(ID, roundId, { notify: revealNotice(roundId, round) });
  const [draft, setDraft] = useState<D | null | undefined>(undefined);
  const [failed, setFailed] = useState<Settled<R> | null>(null);
  const [begun, setBegun] = useState(false);
  const [closing, setClosing] = useState(false);
  const latest = useRef({ ref, read, settle });
  useEffect(() => {
    latest.current = { ref, read, settle };
  });

  useEffect(() => {
    let live = true;
    void readLocal(LOCAL.draft(roundId)).then((v) => live && setDraft(latest.current.read(v)));
    return () => {
      live = false;
    };
  }, [roundId]);

  const seal = useCallback(async (half: Settled<R>): Promise<void> => {
    setBegun(true);
    setFailed(null);
    try {
      await sealRun(latest.current.ref, submit, half.entry, half.ghost);
      arrive(resultPath(roundId, latest.current.ref.round), { replace: true });
    } catch (err) {
      console.warn('word-flotsam: sealing failed', err);
      setFailed(half);
    }
  }, [submit, arrive, roundId]);

  const close = useCallback((half: Settled<R>): void => {
    setClosing(true);
    void seal(half);
  }, [seal]);

  const known = draft !== undefined && !sealed.loading;
  const overdue = run !== undefined && !begun && (now() > run.endsAt + SUBMIT_GRACE_MS || (draft != null && isDone?.(draft) === true));
  // From here on only the round itself ends it, however late its timer fires.
  const inTime = run !== undefined && known && !sealed.myDone && !overdue;
  useEffect(() => {
    if (inTime) setBegun(true);
  }, [inTime]);

  // My other phone was quicker: its entry stands.
  const elsewhere = sealed.myDone && !begun;
  useEffect(() => {
    if (elsewhere) arrive(resultPath(roundId, latest.current.ref.round), { replace: true });
  }, [elsewhere, arrive, roundId]);

  // Time ran out while the app was closed: what was saved is sealed without a word.
  const saved = overdue && known && !elsewhere && draft !== null;
  useEffect(() => {
    if (saved && run && draft) close(latest.current.settle(draft, run));
  }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps

  const phase: Half<D, R>['phase'] = failed ? 'failed' : closing || !known || elsewhere || saved ? 'loading' : !run ? 'before' : overdue ? 'lost' : 'running';
  return useMemo(() => ({
    phase,
    draft: draft ?? null,
    begin(way, startedAt, seconds, empty) {
      setBegun(true);
      setDraft(empty);
      void writeLocal(LOCAL.draft(roundId), empty);
      void startRun(latest.current.ref, way, startedAt, seconds);
    },
    keep: (next) => void writeLocal(LOCAL.draft(roundId), next),
    seal,
    close,
    retry() {
      if (failed) close(failed);
    },
  }), [phase, draft, roundId, seal, close, failed]);
}

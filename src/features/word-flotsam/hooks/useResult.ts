// What every result page needs before it can show anything: my sealed half, theirs once it is open, and repairs.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { useSealedRound, type JsonLike, type SealedRound } from '@/kits/word-duo-kit';
import { ID } from '../config';
import type { RoundDoc, RunDoc } from '../logic/types';
import { playedAt, playPath, type RowState } from '../logic/views';
import { extra, finishSealing } from './rounds';
import { useRoundView } from './useRounds';
import { useSettled } from './useSettled';

export interface ResultView<R> {
  round: RoundDoc | undefined;
  run: RunDoc | undefined;
  state: RowState | null;
  loading: boolean;
  sealed: SealedRound<R>;
  markSeen(): void;
}

export function useResult<R extends JsonLike>(roundId: string): ResultView<R> {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const view = useRoundView(roundId);
  const { round } = view;
  const { round: sealed, markSeen } = useSealedRound<R>(ID, roundId, { notify: false });

  const notMine = useSettled(round !== undefined && !sealed.loading && !sealed.myDone);
  useEffect(() => {
    if (notMine && round) nav.go(playPath(roundId, round), { replace: true });
  }, [notMine]); // eslint-disable-line react-hooks/exhaustive-deps

  const unsaid = round !== undefined && round.status !== 'banked' && sealed.mine != null && playedAt(round, me.id) === null;
  const paired = sealed.theirs != null;
  useEffect(() => {
    if (unsaid && round) void extra('finishing the seal', () => finishSealing({ roundId, round, me, partner }, paired));
  }, [unsaid, paired]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...view, sealed, markSeen };
}

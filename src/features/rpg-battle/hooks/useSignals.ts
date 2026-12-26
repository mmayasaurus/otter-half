// Signals travel beside the plan, never inside it: which signal, and which half of a Splice in which round. No move, no target.
import { useCallback } from 'react';
import { db, useCollection } from '@/core/sdk';
import type { MemberId, Signal } from '@/kits/rpg-engine';
import type { Draft, SignalsDoc } from '../logic/types';
import { offerOf } from '../logic/splice';

export const SIGNALS = 'rpg-battle.signals';
export const signalsId = (runId: string, memberId: MemberId): string => `${runId}.${memberId}`;

/** What is written for a plan. The one before it stays readable for the reveal. */
export function signalsDoc(runId: string, memberId: MemberId, round: number, draft: Pick<Draft, 'slots' | 'signals'>, before?: SignalsDoc): SignalsDoc {
  const splice = offerOf(draft, round);
  const prev = before && before.epoch !== round ? { epoch: before.epoch, signals: before.signals } : before?.prev;
  return { v: 1, runId, memberId, epoch: round, signals: draft.signals.slice(0, 3), ...(splice && { splice }), ...(prev && { prev }) };
}
/** The Signals that went with the plan of one exchange. */
export const signalsAt = (doc: SignalsDoc | undefined, epoch: number): readonly Signal[] =>
  doc?.epoch === epoch ? doc.signals : doc?.prev?.epoch === epoch ? doc.prev.signals : [];

export interface SignalsView { mine?: SignalsDoc; theirs?: SignalsDoc; write(round: number, draft: Pick<Draft, 'slots' | 'signals'>): Promise<void> }
export function useSignals(runId: string, me: MemberId, partner: MemberId | undefined): SignalsView {
  const { docs } = useCollection<SignalsDoc>(SIGNALS);
  const read = (id: MemberId | undefined): SignalsDoc | undefined => (id ? docs.find((d) => d.id === signalsId(runId, id))?.data : undefined);
  const mine = read(me);
  const theirs = read(partner);
  const write = useCallback(
    (round: number, draft: Pick<Draft, 'slots' | 'signals'>) => db.set(SIGNALS, signalsId(runId, me), signalsDoc(runId, me, round, draft, mine)).then(() => undefined),
    [runId, me, mine],
  );
  return { ...(mine && { mine }), ...(theirs && { theirs }), write };
}

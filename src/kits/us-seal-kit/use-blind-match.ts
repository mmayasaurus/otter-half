// Blind match: the hook (spec 3.4, 4.4). Queue, matches and write plans come from match-logic.ts.
import { useEffect, useMemo, useRef } from 'react';
import { db, now, useDoc, useMe, usePartner, type BatchOp } from '@/core/sdk';
import { assertCollection, assertMemberId, assertSealId, latchId, privateVotesId, yesId } from './ids';
import {
  deriveMatch, planAck, planLatch, planReset, planShareDone, planVote, type MatchCtx, type MatchSnapshot,
} from './match-logic';
import { report } from './platform';
import type { BlindMatch, MatchLatchDoc, MatchPrivateDoc, MatchYesDoc } from './types';

export function useBlindMatch(collection: string, deckId: string, optionIds: string[], opts?: { shareDone?: boolean }): BlindMatch {
  assertCollection(collection);
  assertSealId(deckId, 'deckId');
  const me = useMe().id;
  assertMemberId(me);
  const partner = usePartner()?.id;
  const { data: myYes, loading } = useDoc<MatchYesDoc>(collection, yesId(deckId, me));
  const { data: mine } = useDoc<MatchPrivateDoc>(collection, privateVotesId(deckId, me));
  const { data: theirYes } = useDoc<MatchYesDoc>(collection, partner ? yesId(deckId, partner) : null);
  const { data: latch } = useDoc<MatchLatchDoc>(collection, latchId(deckId));
  const shareDone = opts?.shareDone === true;

  // Option lists are usually built inline: keep one identity per content.
  const optionKey = optionIds.join('\n');
  const options = useMemo(() => (optionKey === '' ? [] : optionKey.split('\n')), [optionKey]);
  const view = useMemo(() => deriveMatch({ myYes, theirYes, mine, latch }, options), [myYes, theirYes, mine, latch, options]);

  const latest = useRef({ options, partner });
  useEffect(() => {
    latest.current = { options, partner };
  });

  const actions = useMemo(() => {
    const ctx = (): MatchCtx => ({ coll: collection, deckId, me, now: now() });
    /** Always the newest documents, so two quick swipes never work from the same old picture. */
    const snapshot = (): MatchSnapshot => {
      const other = latest.current.partner;
      return {
        myYes: db.get<MatchYesDoc>(collection, yesId(deckId, me))?.data,
        mine: db.get<MatchPrivateDoc>(collection, privateVotesId(deckId, me))?.data,
        theirYes: other ? db.get<MatchYesDoc>(collection, yesId(deckId, other))?.data : undefined,
        latch: db.get<MatchLatchDoc>(collection, latchId(deckId))?.data,
      };
    };
    const send = (ops: BatchOp[], what: string): void => {
      if (ops.length > 0) void db.batch(ops).catch(report(what));
    };
    const viewNow = (s: MatchSnapshot) => deriveMatch(s, latest.current.options);
    return {
      vote: (id: string, v: 'yes' | 'no' | 'later') => send(planVote(snapshot(), latest.current.options, ctx(), id, v), 'voting'),
      unvote: (id: string) => send(planVote(snapshot(), latest.current.options, ctx(), id, null), 'taking a vote back'),
      ackMatches: (ids?: string[]) => send(planAck(viewNow(snapshot()), ctx(), ids), 'acknowledging a match'),
      resetMine: () => send(planReset(snapshot(), ctx()), 'clearing votes'),
      latch: () => send(planLatch(viewNow(snapshot()), ctx()), 'recording a match'),
      syncDone: () => {
        const s = snapshot();
        send(planShareDone(s, viewNow(s), ctx()), 'sharing that I finished');
      },
    };
  }, [collection, deckId, me]);

  const hasUnlatched = !loading && view.unlatched.length > 0;
  useEffect(() => {
    if (hasUnlatched) actions.latch();
  }, [hasUnlatched, view.unlatched, actions]);

  // An empty option list means "the deck is still loading": leave the marker alone.
  const doneDiffers = shareDone && !loading && options.length > 0 && view.done !== (typeof myYes?.doneAt === 'number');
  useEffect(() => {
    if (doneDiffers) actions.syncDone();
  }, [doneDiffers, actions]);

  return useMemo<BlindMatch>(() => ({
    ready: !loading,
    vote: actions.vote, unvote: actions.unvote, ackMatches: actions.ackMatches, resetMine: actions.resetMine,
    myVotes: view.myVotes, queue: view.queue, mineLeft: view.mineLeft,
    matches: view.matches, matchedAt: view.matchedAt, newMatches: view.newMatches, done: view.done,
    ...(shareDone ? { partnerDone: view.partnerDone, bothDone: view.done && view.partnerDone } : {}),
  }), [loading, actions, view, shareDone]);
}

// Where the fib hides (spec 4.8). The author's sealed note and my sealed guess open together, on the server, whether
// or not the author is around. `settle` below is the only place that plays a guess, and it reads the guess back from
// the sealed document: so a guess survives a reload between the two writes, and cannot be changed.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ConflictError, OfflineError, db, useConnection, useDoc, useMe } from '@/core/sdk';
import { DRAFTS, LOG, SECRETS, SLOW_TIDE_MS } from '../config';
import { author, guesser, sealKey, secretId } from '../logic/tails';
import type { TailsMatch } from '../logic/tails';
import type { Stake, TaleDraft, TaleSecret, Three } from '../logic/types';
import { draftId } from './useTaleDraft';
import { tailsActions } from './useTails';

const RETRY_MS = 3000;
const settling = new Set<string>();

export interface SecretDesk {
  /** My guess for the tale on the table is locked and has not landed yet. */
  pending: { pick: Three; stake: Stake } | null;
  /** It has been a while. */
  slow: boolean;
  lockIn: (pick: Three, stake: Stake) => Promise<'locked' | 'offline' | 'error'>;
}

export function useTaleSecret(matchId: string, match: TailsMatch | undefined, seat: 0 | 1 | null): SecretDesk {
  const me = useMe();
  const { online } = useConnection();
  const state = match?.status === 'active' ? match.state : undefined;
  const k = state?.k ?? 0;
  const guessing = state?.phase === 'guess' && seat !== null;
  const iGuess = guessing && guesser(k) === seat;
  const iTold = guessing && author(k) === seat;
  const them = match && seat !== null ? match.players[seat === 0 ? 1 : 0] : null;
  const { data: mine } = useDoc<TaleSecret>(SECRETS, iGuess ? secretId(matchId, k, me.id) : null);
  const { data: theirs } = useDoc<TaleSecret>(SECRETS, iGuess && them ? secretId(matchId, k, them) : null);
  const [, again] = useState(0);

  const guess = iGuess && mine && 'pick' in mine ? mine : null;
  const fib = theirs && 'fib' in theirs ? theirs.fib : undefined;

  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settle.current), []);
  useEffect(() => {
    const key = sealKey(matchId, k);
    if (!guess || fib === undefined || !online || settling.has(key)) return;
    settling.add(key);
    void tailsActions.play(matchId, { t: 'guess', pick: guess.pick, stake: guess.stake, fib }).then((res) => {
      // Already landed is as good as landed. Anything else gets another go while this screen is open.
      if (!res.ok && res.reason !== 'not-your-turn' && res.reason !== 'finished') {
        console.warn(LOG, 'a guess has not landed yet:', res.reason);
        settle.current = setTimeout(() => again((n) => n + 1), RETRY_MS);
      }
    }).finally(() => settling.delete(key));
  });

  // My sealed note never reached the server, although the tale did: write it again from my private copy.
  useEffect(() => {
    if (!iTold || !online) return;
    const id = secretId(matchId, k, me.id);
    const repair = async (): Promise<void> => {
      await Promise.all([db.load(SECRETS), db.load(DRAFTS)]);
      if (db.get(SECRETS, id) || !(await db.refresh(SECRETS)) || db.get(SECRETS, id)) return;
      const kept = db.get<TaleDraft>(DRAFTS, draftId(matchId, k, me.id))?.data;
      if (kept?.fib === undefined) return;
      await db.set<TaleSecret>(SECRETS, id, { fib: kept.fib }, { sealed: sealKey(matchId, k) });
    };
    repair().catch((err) => console.warn(LOG, 'the sealed note', err));
  }, [iTold, online, matchId, k, me.id]);

  const waiting = guess !== null;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!waiting) return undefined;
    const id = setTimeout(() => setSlow(true), SLOW_TIDE_MS);
    return () => clearTimeout(id);
  }, [waiting, k]);

  const lockIn = useCallback(async (pick: Three, stake: Stake): Promise<'locked' | 'offline' | 'error'> => {
    try {
      await db.set<TaleSecret>(SECRETS, secretId(matchId, k, me.id), { pick, stake }, { ifRev: 0, sealed: sealKey(matchId, k) });
      return 'locked';
    } catch (err) {
      if (err instanceof ConflictError) return 'locked'; // another phone of mine was quicker: that guess stands
      if (err instanceof OfflineError) return 'offline';
      console.warn(LOG, 'locking in', err);
      return 'error';
    }
  }, [matchId, k, me.id]);

  return { pending: guess, slow, lockIn };
}

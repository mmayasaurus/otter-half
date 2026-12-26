// The Raft key (spec 4.4): making it, knowing about it, and coming back aboard with it. The words stay on the phone;
// the server only ever sees their hash.
import { useMemo } from 'react';
import { ApiError, OfflineError, db, newId, now, session, useDoc, useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import type { DayKey, FlagsDoc, RaftKeyState, RedeemInput, RedeemResult } from '../types';
import { sendToMe, sendToPartner } from '../platform/siblings';
import { localDayOf, longDate } from '../platform/time';
import { str } from '../strings';
import { NotAvailableError } from './unavailable';
import { generateWords, keyQrPayload, wordsToKeyHash } from './words';
import { storeWords, useStoredWords } from './words-store';

export const FLAGS = 'meta-settings.flags';
const MAX_DRAWS = 3;
/** How long to wait after too many tries, when the server does not say. */
const PAUSE_S = 600;

/** Six words whose hash the server took. The same six already belonging to someone is all but impossible: draw again. */
async function newKey(list: readonly string[]): Promise<string[]> {
  for (let draw = 1; ; draw++) {
    const words = generateWords(list);
    try {
      await session.setRecoveryKey(await wordsToKeyHash(words));
      return words;
    } catch (err) {
      if (!(err instanceof ApiError && err.code === 'conflict') || draw >= MAX_DRAWS) throw err;
    }
  }
}

async function makeKey(): Promise<string[]> {
  const { me, recoveryKey } = session.get();
  if (!me || recoveryKey === undefined) throw new NotAvailableError('a Raft key');
  const { KEYWORDS } = await import('../content/keywords');
  const words = await newKey(KEYWORDS);
  // Only now: words the server never confirmed would be a promise nobody can keep.
  const madeAt = now();
  const keyId = newId();
  void db.merge<FlagsDoc>(FLAGS, me.id, { v: 1, hasRaftKey: true, raftKeyMadeDay: localDayOf(madeAt), keyId })
    .catch((err: unknown) => console.warn('[meta-settings] Raft key flag', err));
  await storeWords({ words, madeAt, member: me.id, keyId });
  return words;
}

/** `available`: the Raft's server keeps Raft keys. While it is false, offer nothing that needs one. */
export function useRaftKeyStatus(): { available: boolean; mine: boolean; theirs: boolean } {
  const { partner, recoveryKey } = useSession();
  const theirs = useDoc<FlagsDoc>(FLAGS, partner?.id).data?.hasRaftKey === true;
  return useMemo(() => ({ available: recoveryKey !== undefined, mine: recoveryKey === true, theirs }), [recoveryKey, theirs]);
}

export function useRaftKey(): RaftKeyState {
  const { me, recoveryKey } = useSession();
  const inForce = useDoc<FlagsDoc>(FLAGS, me?.id).data?.keyId;
  const stored = useStoredWords();
  const has = recoveryKey === true;
  // The words of a key I have since replaced on another phone open nothing: better none than those.
  const words = has && stored && (inForce === undefined || inForce === stored.keyId) ? stored.words : null;
  return useMemo(
    () => ({ has, wordsOnThisPhone: words, make: makeKey, qrPayload: () => (words ? keyQrPayload(window.location.origin, words) : null) }),
    [has, words],
  );
}

/** The day I made my key, when it is known. */
export function useKeyMadeDay(): DayKey | null {
  const { me } = useSession();
  return useDoc<FlagsDoc>(FLAGS, me?.id).data?.raftKeyMadeDay ?? null;
}

/** My other phones hear that the key was used, my partner that I am on a new phone. */
async function tellOfNewPhone(me: Member): Promise<void> {
  await sendToMe(me.id, {
    kind: 'device.key', tag: 'device:key', link: '/settings/recovery', sealed: false,
    title: str('notice.app.key.title'), body: str('notice.app.key.body', { date: longDate(now()) }),
  });
  if (!session.get().partner) return;
  await sendToPartner({
    kind: 'device.joined', tag: 'device:joined', link: '/', sealed: false,
    title: str('notice.partner.joined.title'), body: str('notice.partner.joined.body'),
  });
}

/**
 * Trades six words for a sign-in: this device is then aboard as their member, private pages included, and the key
 * stays good. Boarding passes are not available yet: they reject with NotAvailableError.
 */
export async function redeem(input: RedeemInput): Promise<RedeemResult> {
  if (input.kind !== 'raft-key') throw new NotAvailableError(`a ${input.kind}`);
  try {
    await session.redeemRecoveryKey(await wordsToKeyHash(input.words));
  } catch (err) {
    if (err instanceof OfflineError) return { ok: false, reason: 'offline' };
    if (err instanceof ApiError && err.code === 'bad_code') return { ok: false, reason: 'unknown' };
    if (err instanceof ApiError && err.code === 'rate_limited') {
      return { ok: false, reason: 'rate-limited', retryAt: now() + (err.retryAfter ?? PAUSE_S) * 1000 };
    }
    throw err;
  }
  const { me } = session.get();
  if (!me) throw new Error('meta-settings: the Raft key was taken, but nobody is signed in');
  void tellOfNewPhone(me).catch((err: unknown) => console.warn('[meta-settings] new phone notice', err));
  return { ok: true, memberId: me.id };
}

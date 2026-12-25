// usePairing: who is aboard, the live tide code, and everything one can do about it.
import { useCallback, useMemo } from 'react';
import { OfflineError } from '@/core/sdk';
import { parseCode } from './codes';
import { PREFS } from './docs';
import { useDraft, useRaft } from './hooks';
import { askMe, pairStateOf } from './logic/pairing';
import { confirmYes, declinePartner, joinRaft, liveCode, shareInvite } from './ops/pairing';
import { useEnv } from './ports';
import type { JoinResult, Pairing, PeekResult, ShareOutcome } from './types';

export function usePairing(): Pairing {
  const env = useEnv();
  const raft = useRaft();
  const ticket = env.identity.useCode();
  const { draft } = useDraft();
  const state = pairStateOf(raft);
  const live = state === 'solo-float' && ticket && ticket.expiresAt > env.device.now() ? ticket : null;

  const regenerate = useCallback(async () => {
    const res = await env.identity.mintCode();
    if (res.ok) return res.value.code;
    throw res.reason === 'offline' ? new OfflineError() : new Error('This Raft has two aboard already');
  }, [env]);

  const peek = useCallback(async (raw: string): Promise<PeekResult> => {
    const code = parseCode(raw);
    if (!code) return { ok: false, reason: 'unknown' };
    const res = await env.identity.peekCode(code);
    return res.ok ? { ok: true, peek: res.value } : res;
  }, [env]);

  /** Joins with the name, colour and otter of the welcome draft (or of the member I already am). */
  const join = useCallback(async (raw: string): Promise<JoinResult> => {
    const code = parseCode(raw);
    if (!code || !draft.name || !draft.color) return { ok: false, reason: 'unknown' };
    const attemptId = draft.joining?.attemptId ?? env.device.newId();
    env.prefs.set(PREFS.draft, { ...draft, joining: { code, peek: draft.joining?.peek ?? null, attemptId } });
    const res = await joinRaft(env, { code, attemptId, me: { name: draft.name, color: draft.color, otter: draft.otter } });
    return res.ok ? { ok: true } : res;
  }, [env, draft]);

  const confirmPartner = useCallback(async (yes: boolean): Promise<void> => {
    if (yes) {
      await confirmYes(env);
      return;
    }
    const res = await declinePartner(env);
    if (!res.ok && res.reason === 'offline') throw new OfflineError();
  }, [env]);

  const share = useCallback(async (): Promise<ShareOutcome> => {
    const res = live ? { ok: true as const, value: live } : await liveCode(env);
    if (!res.ok) throw res.reason === 'offline' ? new OfflineError() : new Error('This Raft has two aboard already');
    const outcome = await shareInvite(env, res.value.code);
    if (outcome === 'blocked') throw new Error('The clipboard is switched off');
    return outcome;
  }, [env, live]);

  return useMemo<Pairing>(() => ({
    state,
    ...(live ? { code: live.code, codeExpiresAt: live.expiresAt } : null),
    ...(raft ? { firstAboard: raft.firstAboard } : null),
    askMeToConfirm: askMe(raft),
    regenerate, join, confirmPartner, peek, share,
  }), [state, live, raft, regenerate, join, confirmPartner, peek, share]);
}

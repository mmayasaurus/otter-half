// The two big moments, launching and joining. They run outside React on purpose: when a session appears or goes,
// the shell swaps its whole tree, so a screen that started one of them may be gone before it ends.
import { useCallback, useSyncExternalStore } from 'react';
import { LIMIT, PREFS, type WelcomeDraft } from '../docs';
import { useEnv, type Env } from '../ports';
import type { JoinFailure } from '../types';
import { tidyName } from '../logic/text';
import { launchRaft, switchRaft } from './pairing';
import { markTiming } from './store';

export type FlowState = { kind: 'idle' } | { kind: 'launching' } | { kind: 'tying' } | { kind: 'tied' } | { kind: 'launch-failed'; reason: 'offline' | 'invalid' };
const IDLE: FlowState = { kind: 'idle' };
const states = new WeakMap<Env, FlowState>();
const listeners = new Set<() => void>();

const setFlow = (env: Env, next: FlowState): void => {
  states.set(env, next);
  listeners.forEach((fn) => fn());
};
export const flowOf = (env: Env): FlowState => states.get(env) ?? IDLE;
export const resetFlow = (env: Env): void => setFlow(env, IDLE);
export function useFlow(): FlowState {
  const env = useEnv();
  const read = () => flowOf(env);
  return useSyncExternalStore(useCallback((fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  }, []), read, read);
}
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const saveDraft = (env: Env, patch: Partial<WelcomeDraft>): void => {
  const cur = env.prefs.get<WelcomeDraft | null>(PREFS.draft, null);
  if (cur) env.prefs.set(PREFS.draft, { ...cur, ...patch, touchedAt: env.device.now() });
};

/** Never shorter than this, so nothing flickers. */
const MIN_SHOW = 600;
const KNOT_SHOW = 900;

export async function runLaunch(env: Env, draft: WelcomeDraft): Promise<boolean> {
  const busy = flowOf(env).kind;
  if (busy === 'launching' || busy === 'tying') return false;
  setFlow(env, { kind: 'launching' });
  saveDraft(env, { launching: true });
  const started = Date.now();
  const res = await launchRaft(env, {
    raftName: tidyName(draft.raftName ?? '', LIMIT.raft),
    me: { name: tidyName(draft.name ?? '', LIMIT.name), color: draft.color ?? '', otter: draft.otter },
  }).catch((error: unknown) => {
    console.warn('[meta-onboarding] launch:', error);
    return { ok: false as const, reason: 'invalid' as const };
  });
  await wait(MIN_SHOW - (Date.now() - started));
  if (!res.ok && !env.identity.raft()) {
    saveDraft(env, { launching: undefined });
    setFlow(env, { kind: 'launch-failed', reason: res.reason });
    return false;
  }
  markTiming(env, 'inviteAt');
  env.nav.go('/welcome/invite', { replace: true });
  env.prefs.set(PREFS.draft, null);
  resetFlow(env);
  return true;
}

/** Joins with the draft; a failure leads back to the code screen with the reason and the draft intact. */
export async function runJoin(env: Env, draft: WelcomeDraft): Promise<boolean> {
  const busy = flowOf(env).kind;
  if (busy === 'launching' || busy === 'tying') return false;
  const code = draft.joining?.code ?? '';
  // The attempt id is stored before the first try, so a lost answer can be asked for again.
  const attemptId = draft.joining?.attemptId ?? env.device.newId();
  const joining = { peek: null, ...draft.joining, code, attemptId };
  env.prefs.set(PREFS.draft, { ...draft, joining, problem: undefined });
  setFlow(env, { kind: 'tying' });
  const started = Date.now();
  let reason: JoinFailure | null = null;
  try {
    const res = await switchRaft(env, { ...draft, name: tidyName(draft.name ?? '', LIMIT.name), joining });
    if (!res.ok) reason = res.reason;
  } catch (error) {
    console.warn('[meta-onboarding] join:', error);
    if (!((env.identity.raft()?.members.length ?? 0) > 1)) reason = 'offline';
  }
  await wait(MIN_SHOW - (Date.now() - started));
  if (reason) {
    saveDraft(env, { step: 'join', joining: undefined, problem: { reason, code } });
    env.nav.go('/join', { replace: true });
    resetFlow(env);
    return false;
  }
  setFlow(env, { kind: 'tied' });
  await wait(KNOT_SHOW);
  env.nav.go('/welcome/aboard', { replace: true });
  env.prefs.set(PREFS.draft, null);
  resetFlow(env);
  return true;
}

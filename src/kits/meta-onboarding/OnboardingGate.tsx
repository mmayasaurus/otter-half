// Applies resolveGate() to the current address: shows its children, or sends the person where they belong.
import { useEffect, useState, type ReactElement } from 'react';
import { resolveGate } from './gate';
import { useDraft, useRaft } from './hooks';
import { readPendingCode } from './ops/pairing';
import { continueRestart, restartPlan } from './ops/restart';
import { quietly } from './ops/store';
import { useEnv } from './ports';
import type { GateProps } from './types';

export function OnboardingGate({ children }: GateProps): ReactElement {
  const env = useEnv();
  const raft = useRaft();
  const removed = env.identity.useRemoved();
  const { path, search } = env.nav.useLocation();
  const { draft } = useDraft();
  const known = raft !== undefined;
  const decision = resolveGate({
    path, search, removed,
    standalone: env.device.standalone(),
    platform: env.device.platform(),
    hasSession: Boolean(raft),
    installSkipped: env.device.installSkipped(),
    pendingCode: raft === null ? readPendingCode(env) : undefined,
    joining: Boolean(draft.joining ?? draft.launching),
  });
  const to = known && decision.kind === 'redirect' ? decision.to : null;
  useEffect(() => {
    if (to) env.nav.go(to, { replace: true });
  }, [env, to]);
  // A Raft that was being set out again when the app closed: finish that before anything else.
  const [resuming, setResuming] = useState(() => restartPlan(env) !== null);
  useEffect(() => {
    if (raft !== null) return;
    const go = () => void quietly('starting over', () => continueRestart(env)).finally(() => setResuming(false));
    go();
    window.addEventListener('online', go);
    return () => window.removeEventListener('online', go);
  }, [env, raft]);
  if (!known || to || (raft === null && resuming)) return <div className="h-full bg-bg" />;
  return <>{children}</>;
}

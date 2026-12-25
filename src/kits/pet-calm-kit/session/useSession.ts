// useSession: a timer that never loses what you did. All time is derived from the record's timestamps, so a
// backgrounded, throttled or sleeping page reports the right elapsed time the moment it looks again.
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { now } from '@/core/sdk';
import type { SessionHandle, UseSessionOpts } from '../types';
import { clearCheckpoint, saveCheckpoint } from './checkpoint';
import { createSessionCore, type SessionCore } from './core';
import { useWakeLock } from './useWakeLock';

export const SESSION_POLL_MS = 250;

export function useSession(opts: UseSessionOpts): SessionHandle {
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const coreRef = useRef<SessionCore | null>(null);
  if (coreRef.current === null) {
    coreRef.current = createSessionCore({ now, opts: () => optsRef.current, saveCheckpoint, clearCheckpoint });
  }
  const core = coreRef.current;
  const snap = useSyncExternalStore(core.subscribe, core.getSnapshot, core.getSnapshot);

  // Page lifecycle. Leaving while a session is open still reports it (`endedBy: 'left'`). The finish runs
  // from a microtask and is skipped when this same hook instance has mounted again (React StrictMode).
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') core.hidden();
      else core.sync();
    };
    const onReturn = () => core.sync();
    const onPageHide = () => core.checkpoint();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onReturn);
    window.addEventListener('focus', onReturn);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      mounted.current = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onReturn);
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('pagehide', onPageHide);
      queueMicrotask(() => {
        if (!mounted.current) core.leave();
      });
    };
  }, [core]);

  const running = snap.state === 'running';
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => core.sync(), SESSION_POLL_MS);
    return () => clearInterval(id);
  }, [core, running]);

  useWakeLock(running && opts.keepAwake === true);

  return useMemo<SessionHandle>(
    () => ({
      state: snap.state,
      elapsedSec: snap.elapsedSec,
      remainingSec: snap.remainingSec,
      progress: snap.progress,
      autoPaused: snap.autoPaused,
      summary: snap.summary,
      elapsedMs: core.elapsedMs,
      start: core.start,
      pause: core.pause,
      resume: core.resume,
      stop: core.stop,
    }),
    [snap, core],
  );
}

// The app root. Applies device preferences, mounts the UI kit's overlay root, and gates on the session:
// loading splash → onboarding while signed out → the main frame once ready.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { UiRoot, toast } from '@/core/ui';
import { useSession } from '@/core/sdk';
import { sfx } from '@/core/fx';
import { PREF, usePref } from '@/core/prefs';
import { ShellRouteView, loadFeatures, loadShellExtensions, useShellRoute } from '@/core/registry';
import { go } from '@/core/nav';
import { useLocation } from 'wouter';
import { forgetDevice } from './boot/forget';
import { getLanding } from './boot/landing';
import { useThemeSync } from './boot/theme';
import { isPublicPath, pageExplainsLeaving, signedOutPath } from './logic/gate';
import { startInstallWatcher } from './pwa/install';
import { startServiceWorker } from './pwa/sw';
import { ErrorBoundary } from './host/ErrorBoundary';
import { CrashFallback } from './frame/CrashFallback';
import { MainFrame } from './frame/MainFrame';
import { Splash } from './frame/Splash';
import { Onboarding } from './onboarding/Onboarding';

/** Browsers only let sound start from a gesture: wake the audio system on the very first touch or key press. */
function useAudioUnlock(): void {
  useEffect(() => {
    const unlock = () => {
      void sfx.unlock();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
  }, []);
}

/** Signed out: a kit's own onboarding screen when one claims the path, otherwise the built-in flow. */
function SignedOut() {
  const [path] = useLocation();
  const { match } = useShellRoute(signedOutPath(path));
  if (match) return <ShellRouteView match={match} fallback={<Splash />} errorFallback={<Onboarding />} />;
  return <Onboarding />;
}

/** A restart of the Raft (onboarding's "That's not my person") signs out for a moment and is back within this time. */
const SIGNED_OUT_FOR_GOOD_MS = 3_000;

/**
 * Says why the welcome page is showing: often it was the other phone that deleted the Raft. Waits until the phone is
 * certainly signed out, and stays silent where the page itself explains it.
 */
function useLeftRaftToast(signedOut: boolean, path: string): (left: boolean) => void {
  const [left, setLeft] = useState(false);
  const explained = pageExplainsLeaving(path);
  useEffect(() => {
    if (!left || !signedOut) return;
    if (explained) return setLeft(false);
    const timer = window.setTimeout(() => {
      setLeft(false);
      toast('This phone is no longer on the Raft', { icon: '⚓' });
    }, SIGNED_OUT_FOR_GOOD_MS);
    return () => window.clearTimeout(timer);
  }, [left, signedOut, explained]);
  return setLeft;
}

function Gate() {
  const session = useSession();
  const { loading } = useShellRoute('/');
  const ready = session.status === 'ready' && session.me !== null && session.space !== null;
  const [path] = useLocation();
  // Just signed in on this page: the built-in onboarding left word where to go. Go there before the frame mounts,
  // or its redirect for finished onboarding addresses would race us.
  const wasSignedOut = useRef(false);
  const wasReady = useRef(false);
  const landing = ready && wasSignedOut.current ? getLanding() : null;
  const setLeftRaft = useLeftRaftToast(session.status === 'signed-out', path);
  useLayoutEffect(() => {
    if (session.status === 'signed-out') {
      wasSignedOut.current = true;
      if (!wasReady.current) return;
      // Signed out, or the Raft was deleted, here or on another device.
      wasReady.current = false;
      forgetDevice();
      if (!isPublicPath(path)) go('/', { replace: true });
      setLeftRaft(true);
    } else if (ready) {
      wasReady.current = true;
      wasSignedOut.current = false;
      setLeftRaft(false);
      if (landing && landing !== path) go(landing, { replace: true });
    }
  }, [ready, session.status, landing, path, setLeftRaft]);

  if (landing && landing !== path) return <Splash />;
  if (session.status === 'loading' || loading) return <Splash />;
  // A different member or Raft on this device starts from a clean frame.
  return ready ? <MainFrame key={`${session.space!.id}.${session.me!.id}`} /> : <SignedOut />;
}

export function Root() {
  useThemeSync();
  useAudioUnlock();
  const [reducedMotion] = usePref<boolean>(PREF.reducedMotion, false);

  useEffect(() => {
    startInstallWatcher();
    startServiceWorker();
    // Warm both registries while the session is being read.
    void loadFeatures();
    void loadShellExtensions();
  }, []);

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <ErrorBoundary fallback={(error, reset) => <CrashFallback error={error} onRetry={reset} standalone />}>
        <Gate />
      </ErrorBoundary>
      <UiRoot />
    </MotionConfig>
  );
}

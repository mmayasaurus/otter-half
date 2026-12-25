// The app root. Applies device preferences, mounts the UI kit's overlay root, and gates on the session:
// loading splash → onboarding while signed out → the main frame once ready.
import { useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import { UiRoot } from '@/core/ui';
import { useSession } from '@/core/sdk';
import { sfx } from '@/core/fx';
import { PREF, usePref } from '@/core/prefs';
import { loadFeatures } from '@/core/registry';
import { useThemeSync } from './boot/theme';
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

function Gate() {
  const session = useSession();
  if (session.status === 'loading') return <Splash />;
  if (session.status === 'signed-out' || !session.me || !session.space) return <Onboarding />;
  return <MainFrame />;
}

export function Root() {
  useThemeSync();
  useAudioUnlock();
  const [reducedMotion] = usePref<boolean>(PREF.reducedMotion, false);

  useEffect(() => {
    startInstallWatcher();
    startServiceWorker();
    void loadFeatures(); // warm the registry while the session is being read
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



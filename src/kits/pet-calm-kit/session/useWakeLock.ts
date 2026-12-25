// Keeps the screen awake while `active`. Feature-detected and silent: an unsupported or refused wake lock
// never blocks anything, the returned flags simply say so. No hidden-video tricks.
import { useEffect, useState } from 'react';

function wakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator && typeof document !== 'undefined';
}

export function useWakeLock(active: boolean): { supported: boolean; held: boolean } {
  const supported = wakeLockSupported();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!active || !supported) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    let asking = false;

    const request = async () => {
      if (cancelled || asking || sentinel || document.visibilityState !== 'visible') return;
      asking = true;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void got.release().catch(() => undefined);
          return;
        }
        sentinel = got;
        setHeld(true);
        got.addEventListener('release', () => {
          // The browser drops the lock whenever the page is hidden; ask again when it is back.
          if (sentinel === got) sentinel = null;
          if (!cancelled) setHeld(false);
        });
      } catch {
        if (!cancelled) setHeld(false);
      } finally {
        asking = false;
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void request();
    };

    void request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      const s = sentinel;
      sentinel = null;
      if (s) void s.release().catch(() => undefined);
      setHeld(false);
    };
  }, [active, supported]);

  return { supported, held };
}

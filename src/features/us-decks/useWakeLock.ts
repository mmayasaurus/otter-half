// A phone lying on the table between two people should not go dark mid-sentence. Where the browser cannot do this, or
// says no, nothing happens and nothing is said: the evening works the same.
import { useEffect } from 'react';

export function useWakeLock(wanted: boolean): void {
  useEffect(() => {
    if (!wanted || !('wakeLock' in navigator)) return undefined;
    let over = false;
    let lock: Promise<WakeLockSentinel | null> | null = null;
    const letGo = (held: Promise<WakeLockSentinel | null> | null): void => {
      void held?.then((sentinel) => sentinel?.release()).catch(() => undefined);
    };
    // The browser takes the lock back whenever the app is hidden, so every return asks again.
    const ask = (): void => {
      if (over || document.visibilityState !== 'visible') return;
      letGo(lock);
      lock = navigator.wakeLock.request('screen').catch(() => null);
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', ask);
      letGo(lock);
    };
  }, [wanted]);
}

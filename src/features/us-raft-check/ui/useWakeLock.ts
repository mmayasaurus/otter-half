// Keeps the screen on while you sit side by side. Where the browser cannot, or will not, nothing happens.
import { useEffect } from 'react';

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const ask = async (): Promise<void> => {
      if (over || document.visibilityState !== 'visible') return;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (over) await got.release();
        else lock = got;
      } catch {
        // refused (low battery, not allowed): the screen simply dims as usual
      }
    };
    const back = (): void => void ask(); // the browser lets go whenever the page is hidden
    void ask();
    document.addEventListener('visibilitychange', back);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', back);
      lock?.release().catch(() => undefined);
    };
  }, [active]);
}

// "Both here": a flag that lives as long as the page is on screen, and is stored nowhere (spec 4.14).
import { useEffect } from 'react';
import { setPresence } from '@/core/sdk';

export function useShareMyPresence(): void {
  useEffect(() => {
    const tell = (): void => setPresence({ usAlmanac: document.visibilityState === 'visible' ? true : null });
    tell();
    document.addEventListener('visibilitychange', tell);
    return () => {
      document.removeEventListener('visibilitychange', tell);
      setPresence({ usAlmanac: null });
    };
  }, []);
}

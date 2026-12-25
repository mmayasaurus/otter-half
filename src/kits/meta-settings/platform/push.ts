// What this browser itself says about notifications. Turning them on and off belongs to meta-push, which draws its
// own card in the slot 'meta-settings.push'; this is what the Locker can say truthfully without it.
import { useEffect, useState } from 'react';

export type PhonePush = 'unknown' | 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

export async function readPush(): Promise<PhonePush> {
  const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (apple && !window.matchMedia('(display-mode: standalone)').matches) return 'needs-install';
  if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const worker = await navigator.serviceWorker.getRegistration();
  return (await worker?.pushManager.getSubscription()) ? 'on' : 'off';
}

export function usePhonePush(): PhonePush {
  const [state, setState] = useState<PhonePush>('unknown');
  useEffect(() => {
    let here = true;
    const look = () => void readPush().then((s) => here && setState(s), () => here && setState('unknown'));
    look();
    document.addEventListener('visibilitychange', look); // back from the phone's own settings
    return () => {
      here = false;
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  return state;
}

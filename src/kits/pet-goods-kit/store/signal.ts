// "Is there a signal?" outside React. The SDK's connection state is only available as a hook, so the browser's own
// flag answers here (a purchase that is wrong about it is refused by the server call itself), and mounted hooks
// report when the realtime connection comes back.
const subs = new Set<() => void>();
let realtime: boolean | undefined;

export const hasSignal = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;

const back = (): void => { for (const cb of [...subs]) cb(); };

/** Called by hooks with useConnection().online. */
export function realtimeIs(online: boolean): void {
  if (online && realtime === false) back();
  realtime = online;
}

/** Calls back whenever the signal returns. */
export function onSignal(cb: () => void): () => void {
  subs.add(cb);
  if (typeof window !== 'undefined') window.addEventListener('online', cb);
  return () => {
    subs.delete(cb);
    if (typeof window !== 'undefined') window.removeEventListener('online', cb);
  };
}

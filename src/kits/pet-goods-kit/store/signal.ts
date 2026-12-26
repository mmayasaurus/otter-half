// "Is there a signal?" outside React.
import { connection } from '@/core/sdk';

export const hasSignal = (): boolean => connection.get().online;

/** Calls back every time the connection comes back; returns an unsubscribe. */
export function onSignal(cb: () => void): () => void {
  let was = connection.get().online;
  return connection.subscribe(() => {
    const is = connection.get().online;
    const back = is && !was;
    was = is;
    if (back) cb();
  });
}

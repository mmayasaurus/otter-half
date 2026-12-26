// Events (spec 3.3). Three are internal: `late` is pairs that settled when nobody was looking at a chip, for the host's
// quiet toast; `answered` says this phone is done asking for a settlement, however that went; `knows` that my
// own pointers have arrived.
import type { PairKey, RewardEvents, RewardReceipt } from './types';

export interface LateNews {
  receipt: RewardReceipt;
  pair: PairKey;
  /** Settled while this phone was closed. */
  backlog: boolean;
}
export interface InternalEvents extends RewardEvents {
  late: LateNews[];
  answered: { id: string };
  knows: Record<string, never>;
}

type Listener<E extends keyof InternalEvents> = (event: InternalEvents[E]) => void;
const listeners = new Map<keyof InternalEvents, Set<Listener<never>>>();

export function on<E extends keyof InternalEvents>(event: E, cb: Listener<E>): () => void {
  let set = listeners.get(event);
  if (!set) listeners.set(event, (set = new Set()));
  set.add(cb as Listener<never>);
  return () => {
    set.delete(cb as Listener<never>);
  };
}

export function emit<E extends keyof InternalEvents>(event: E, payload: InternalEvents[E]): void {
  for (const cb of [...(listeners.get(event) ?? [])]) {
    try {
      (cb as Listener<E>)(payload);
    } catch (error) {
      console.error(`[rewards] a "${event}" listener threw`, error);
    }
  }
}

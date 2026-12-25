// "Both pads are down right now": two tiny messages on a realtime channel, nothing stored (spec 4.5, Live).
import { RHYTHM } from './config';
import { crew, onSession, pawChannel } from './platform';
import type { PawSignal } from './platform';

let mineDown = false;
let partnerDown = false;
let expiry: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

const tell = (): void => [...listeners].forEach((fn) => fn());

function setPartner(down: boolean): void {
  clearTimeout(expiry);
  // A pad that went down and then lost its connection must not shimmer for ever.
  if (down) expiry = setTimeout(() => setPartner(false), RHYTHM.paw.downTimeoutMs);
  if (partnerDown === down) return;
  partnerDown = down;
  tell();
}

export function subscribePawLive(cb: () => void): () => void {
  listeners.add(cb);
  if (!stop) {
    let off = (): void => {};
    let joined = false;
    const join = (): void => {
      if (joined || !crew()) return;
      joined = true;
      off = pawChannel().on((msg: PawSignal, from: string) => {
        if (from !== crew()?.me) setPartner(msg?.t === 'down');
      });
    };
    join();
    const offSession = onSession(join);
    stop = () => {
      off();
      offSession();
    };
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size > 0) return;
    stop?.();
    stop = null;
    clearTimeout(expiry);
    partnerDown = false;
  };
}

export function setMyPad(down: boolean): void {
  if (mineDown === down) return;
  mineDown = down;
  if (crew()) pawChannel().send({ t: down ? 'down' : 'up' });
  tell();
}

export const isPartnerHolding = (): boolean => partnerDown;
export const isLive = (): boolean => partnerDown && mineDown;

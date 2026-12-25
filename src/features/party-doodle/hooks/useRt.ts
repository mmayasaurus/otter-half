// Small ephemeral signals between two phones in the same round or set (spec 5.5). Never needed for correctness.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useChannel } from '@/core/sdk';
import type { PartnerState } from '@/kits/party-stage-kit';
import { HERE_MS, HERE_TTL_MS, KEY, TYPING_EVERY_MS, TYPING_TTL_MS } from '../config';
import type { Verdict } from '../logic/types';

type RtMsg =
  | { t: 'here'; role: 'draw' | 'guess' | 'room' }
  | { t: 'typing' }
  | { t: 'guess'; text: string; verdict: Verdict };

export interface Rt {
  partnerState: PartnerState;
  /** heard within the last 25 seconds */
  here: boolean;
  typing(): void;
  guess(text: string, verdict: Verdict): void;
}

/** True for `ms` after each touch. */
function useFade(ms: number): [boolean, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const touch = useCallback(() => {
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), ms);
  }, [ms]);
  return [on, touch];
}

export function useRt(id: string, role: 'draw' | 'guess' | 'room', onGuess?: (text: string, verdict: Verdict) => void): Rt {
  const [here, heard] = useFade(HERE_TTL_MS);
  const [thinking, thought] = useFade(TYPING_TTL_MS);
  const greeted = useRef(false);
  const send = useChannel<RtMsg>(KEY.rtChannel(id), (msg) => {
    heard();
    if (msg.t === 'typing') thought();
    if (msg.t === 'guess') onGuess?.(msg.text, msg.verdict);
    // answer the first hello at once, so nobody waits ten seconds to be seen
    if (msg.t === 'here' && !greeted.current) {
      greeted.current = true;
      send({ t: 'here', role });
    }
  });
  useEffect(() => {
    greeted.current = false;
    const hello = (): void => send({ t: 'here', role });
    hello();
    const every = setInterval(hello, HERE_MS);
    return () => clearInterval(every);
  }, [send, role]);
  const last = useRef(0);
  const typing = useCallback(() => {
    const t = performance.now();
    if (t - last.current < TYPING_EVERY_MS) return;
    last.current = t;
    send({ t: 'typing' });
  }, [send]);
  const guess = useCallback((text: string, verdict: Verdict) => send({ t: 'guess', text, verdict }), [send]);
  return { partnerState: thinking ? 'thinking' : here ? 'here' : 'away', here: here || thinking, typing, guess };
}

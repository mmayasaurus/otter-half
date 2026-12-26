// The small live things: where my partner is looking, and a paw stretched out for a Splice. Nothing here is ever stored.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useChannel } from '@/core/sdk';
import type { Half } from '../logic/splice';
import type { LiveMsg } from '../logic/types';

const FORGET_MS = 4000;
const EVERY_MS = 250;

export interface LiveView {
  look: string | null;
  reach: { round: number; half: Half } | null;
  sendLook(uid: string | null): void;
  sendReach(round: number, half: Half | null): void;
  sendSealed(round: number): void;
}

export function useLive(runId: string, onSealed: (round: number) => void): LiveView {
  const [look, setLook] = useState<string | null>(null);
  const [reach, setReach] = useState<LiveView['reach']>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastLook = useRef(0);
  const send = useChannel<LiveMsg>('rpg-battle.live', (m) => {
    if (m.run !== runId) return;
    if (m.t === 'look') {
      setLook(m.uid);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setLook(null), FORGET_MS);
    } else if (m.t === 'reach') setReach(m.half ? { round: m.round, half: m.half } : null);
    else onSealed(m.round);
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const sendLook = useCallback((uid: string | null) => {
    const t = performance.now();
    if (uid !== null && t - lastLook.current < EVERY_MS) return;
    lastLook.current = t;
    send({ t: 'look', run: runId, uid });
  }, [send, runId]);
  const sendReach = useCallback((round: number, half: Half | null) => send({ t: 'reach', run: runId, round, half }), [send, runId]);
  const sendSealed = useCallback((round: number) => send({ t: 'sealed', run: runId, round }), [send, runId]);
  return useMemo(() => ({ look, reach, sendLook, sendReach, sendSealed }), [look, reach, sendLook, sendReach, sendSealed]);
}

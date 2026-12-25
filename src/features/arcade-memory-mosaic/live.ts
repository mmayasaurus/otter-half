// The live side of a board: the channel, message counters, and "who is at the table" presence (spec 4.8).
import { useCallback, useEffect, useRef } from 'react';
import { now, setPresence, useChannel, usePresence } from '@/core/sdk';
import { LIVE } from './data';
import { nextCounter } from './logic/holds';
import type { LiveMsg, Offset } from './types';

export type Outgoing =
  | ({ t: 'grab' | 'drag'; g: number } & Offset)
  | ({ t: 'drop'; g: number; snapped: boolean } & Offset)
  | { t: 'cancel'; g: number };

const isMsg = (m: unknown): m is LiveMsg => {
  const d = m as Partial<Record<string, unknown>> | null;
  if (!d || typeof d !== 'object' || typeof d.p !== 'string' || typeof d.n !== 'number' || typeof d.g !== 'number') return false;
  return d.t === 'cancel' || ((d.t === 'grab' || d.t === 'drag' || d.t === 'drop') && Number.isFinite(d.ox) && Number.isFinite(d.oy));
};

/** Sends my holds and hands the partner's to `onMessage`. Best effort: nothing here is needed for correctness. */
export function useLiveBoard(puzzleId: string, onMessage: (msg: LiveMsg) => void): (msg: Outgoing) => void {
  const counter = useRef(0);
  const send = useChannel<LiveMsg>(LIVE, (msg) => {
    if (isMsg(msg)) onMessage(msg);
  });
  return useCallback((msg: Outgoing) => {
    counter.current = nextCounter(counter.current, now());
    send({ ...msg, p: puzzleId, n: counter.current } as LiveMsg);
  }, [send, puzzleId]);
}

/** Says which board I am at, and whether I am puzzling or resting. */
export function useAtTable(puzzleId: string, active: boolean): void {
  useEffect(() => {
    setPresence({ mosaic: puzzleId, mosaicActive: active });
  }, [puzzleId, active]);
  useEffect(() => () => setPresence({ mosaic: null, mosaicActive: null }), [puzzleId]);
}

export function usePartnerAt(puzzleId: string): { here: boolean; active: boolean } {
  const { online, state } = usePresence();
  const here = online && state.mosaic === puzzleId;
  return { here, active: here && state.mosaicActive === true };
}

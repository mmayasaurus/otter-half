// The partner's raw score during a live round: small messages, best effort, never a word (spec 4.7).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useChannel } from '@/core/sdk';
import { ID } from '../config';

interface Tick {
  k: 'tick';
  raw: number;
  count: number;
}
const REPEAT_MS = 4000;
const isTick = (msg: unknown): msg is Tick => {
  const m = msg as Partial<Tick> | null;
  return typeof m === 'object' && m !== null && m.k === 'tick' && Number.isFinite(m.raw) && Number.isFinite(m.count);
};

export function useLiveTicks(roundId: string): { theirs: { raw: number; count: number }; send(raw: number, count: number): void } {
  const [theirs, setTheirs] = useState({ raw: 0, count: 0 });
  const mine = useRef<Tick>({ k: 'tick', raw: 0, count: 0 });
  const publish = useChannel<Tick>(`${ID}.ticks.${roundId}`, (msg) => {
    if (isTick(msg)) setTheirs({ raw: msg.raw, count: msg.count });
  });
  // A missed message is corrected by the next one, so say it again now and then.
  useEffect(() => {
    const timer = setInterval(() => publish(mine.current), REPEAT_MS);
    return () => clearInterval(timer);
  }, [publish]);
  const send = useCallback((raw: number, count: number) => {
    mine.current = { k: 'tick', raw, count };
    publish(mine.current);
  }, [publish]);
  return { theirs, send };
}

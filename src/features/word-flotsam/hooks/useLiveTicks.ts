// The partner's numbers during a live round: small messages, best effort, never a word (spec 4.8).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useChannel } from '@/core/sdk';
import { ID } from '../config';

export interface Tick {
  k: 'tick';
  raw: number;
  count: number;
  caught: boolean;
}
const REPEAT_MS = 4000;
const NOTHING: Tick = { k: 'tick', raw: 0, count: 0, caught: false };

export function isTick(msg: unknown): msg is Tick {
  const m = msg as Partial<Tick> | null;
  return typeof m === 'object' && m !== null && m.k === 'tick' && Number.isFinite(m.raw) && Number.isFinite(m.count) && typeof m.caught === 'boolean';
}

export function useLiveTicks(roundId: string): { theirs: Tick; send(tick: Omit<Tick, 'k'>): void } {
  const [theirs, setTheirs] = useState<Tick>(NOTHING);
  const mine = useRef<Tick>(NOTHING);
  const publish = useChannel<Tick>(`${ID}.ticks.${roundId}`, (msg) => {
    if (isTick(msg)) setTheirs(msg);
  });
  // A missed message is corrected by the next one, so say it again now and then.
  useEffect(() => {
    const timer = setInterval(() => publish(mine.current), REPEAT_MS);
    return () => clearInterval(timer);
  }, [publish]);
  const send = useCallback((tick: Omit<Tick, 'k'>) => {
    mine.current = { k: 'tick', ...tick };
    publish(mine.current);
  }, [publish]);
  return { theirs, send };
}

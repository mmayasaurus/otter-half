// The stored daily ring, and where its petals sit on this phone.
import { useCallback, useEffect, useState } from 'react';
import { useConnection, useDoc, useSpace } from '@/core/sdk';
import type { Dictionary } from '@/kits/word-kit';
import { usePuzzle, useRaftDay } from '@/kits/word-duo-kit';
import { GEN_VERSION } from '@/kits/word-puzzle-kit';
import { DAILY_COLL, MODULE, dailyKey } from '../config';
import { initialOrder, isOrderOf, makePayload, swayOrder } from '../logic/ring';
import type { DayKey, RingPayload } from '../types';
import { readLocal, writeLocal } from './local';

export interface DailyRing {
  ring: RingPayload | null;
  status: 'loading' | 'ready' | 'offline' | 'error';
  retry(): void;
}

/** Today's ring: made once by whichever phone looks first, read by the other. */
export function useDailyRing(dayKey: DayKey, core: Dictionary | null): DailyRing {
  const key = dailyKey(dayKey);
  const space = useSpace();
  const { ready } = useRaftDay();
  const { online } = useConnection();
  const { doc, loading } = useDoc(DAILY_COLL, key);
  // A stored ring can be shown before the dictionary is in; making one needs both the dictionary and the Raft's day.
  const canMake = core !== null && ready;
  const handle = usePuzzle<RingPayload>(MODULE, key, () => makePayload(core as Dictionary, space.id, dayKey), {
    genVersion: GEN_VERSION,
    dictVersion: core?.version ?? '',
    enabled: doc !== undefined || canMake,
  });
  const status =
    handle.puzzle ? 'ready'
    : handle.status === 'offline' || handle.status === 'error' ? handle.status
    : !loading && !online && !canMake ? 'offline'
    : 'loading';
  return { ring: handle.puzzle?.payload ?? null, status, retry: handle.retry };
}

/** The six petals in this phone's order. Sway never lands on the order it started from. */
export function usePetals(ringKey: string, letters: string | null): { order: string; sway(): void } {
  const [held, setHeld] = useState<{ ringKey: string; order: string } | null>(null);
  useEffect(() => {
    if (!letters) return;
    let alive = true;
    void readLocal<string>('order', ringKey).then((saved) => {
      if (alive && isOrderOf(saved, letters)) setHeld((now) => (now?.ringKey === ringKey ? now : { ringKey, order: saved }));
    });
    return () => {
      alive = false;
    };
  }, [ringKey, letters]);
  const order = !letters ? '' : held?.ringKey === ringKey && isOrderOf(held.order, letters) ? held.order : initialOrder(ringKey, letters);
  const sway = useCallback(() => {
    if (!order) return;
    const next = swayOrder(order, Math.random);
    setHeld({ ringKey, order: next });
    void writeLocal('order', ringKey, next);
  }, [order, ringKey]);
  return { order, sway };
}

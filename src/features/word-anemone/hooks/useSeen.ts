// What this phone last showed of a ring: drives "while you were out", the dots on new words and the one-time rank-up.
import { useCallback, useEffect, useRef, useState } from 'react';
import { now } from '@/core/sdk';
import { SEEN_KEEP } from '../config';
import { dropLocal, localIds, readLocal, writeLocal } from './local';

export interface Seen {
  rank: number;
  at: number;
}
/** One stretch of looking at a ring: from opening it (or coming back to the app) to leaving. */
export interface Visit {
  ringKey: string;
  /** what this phone had shown before */
  before: Seen;
  startedAt: number;
}

const NOTHING: Seen = { rank: 1, at: 0 };

export function useSeen(ringKey: string): { visit: Visit | null; mark(rank: number): void } {
  const [visit, setVisit] = useState<Visit | null>(null);
  const latest = useRef<Seen>(NOTHING);

  useEffect(() => {
    let alive = true;
    const begin = async (): Promise<void> => {
      const saved = await readLocal<Seen>('seen', ringKey);
      const before = saved && typeof saved.rank === 'number' && typeof saved.at === 'number' ? saved : NOTHING;
      if (!alive) return;
      latest.current = before;
      setVisit({ ringKey, before, startedAt: now() });
    };
    void begin();
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') void begin();
    };
    document.addEventListener('visibilitychange', onVisible);
    void localIds('seen').then((ids) => {
      for (const id of ids.slice(0, Math.max(0, ids.length - SEEN_KEEP))) if (id !== ringKey) void dropLocal('seen', id);
    });
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ringKey]);

  const mark = useCallback(
    (rank: number) => {
      const next = { rank: Math.max(rank, latest.current.rank), at: now() };
      latest.current = next;
      void writeLocal('seen', ringKey, next);
    },
    [ringKey],
  );
  return { visit: visit?.ringKey === ringKey ? visit : null, mark };
}

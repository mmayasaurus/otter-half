// What outlives a single screen: the day's kindness entry with its toast, and the bundle on its way across the
// scene (it leaves the composer and lands on the home screen).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { newId, useMe } from '@/core/sdk';
import { day } from '@/core/services';
import { CareToast, logCare, noteRippleEvent } from '@/kits/pet-cove-kit';
import type { CareResult } from '@/kits/pet-cove-kit';
import { FEATURE, mergeMe, readMe } from './data';
import { kindnessDue } from './logic/kindness';
import type { ItemId } from './types';
import type { Tuck } from './ui/Scene';

export interface Pockets {
  /** Call after any kind act. The first one of a local day logs a private kindness entry (spec 4.9). */
  afterSend(kind: 'gift' | 'paper' | 'jar'): void;
  tuck: Tuck | null;
  startTuck(wrap: ItemId): void;
  endTuck(): void;
}
/** Longer than the animation: a bundle whose scene was left halfway does not set off again later. */
const TUCK_MS = 3_000;
const Ctx = createContext<Pockets | null>(null);

export function usePockets(): Pockets {
  const value = useContext(Ctx);
  if (!value) throw new Error('usePockets outside PocketsProvider');
  return value;
}

export function PocketsProvider({ children }: { children: ReactNode }): ReactNode {
  const meId = useMe().id;
  const [tuck, setTuck] = useState<Tuck | null>(null);
  const [result, setResult] = useState<CareResult | null>(null);
  const logging = useRef(false);
  useEffect(() => {
    if (!tuck) return;
    const t = setTimeout(() => setTuck(null), TUCK_MS);
    return () => clearTimeout(t);
  }, [tuck]);

  const logKindness = useCallback(async () => {
    if (logging.current) return;
    logging.current = true; // before the first await, or two quick kindnesses would both see an unlogged day
    const today = day.today();
    try {
      if (!kindnessDue(await readMe(meId), today)) return;
      await mergeMe(meId, { kindDay: today });
      try {
        setResult(await logCare({ kind: 'kindness', source: FEATURE, share: 'me' }));
      } catch (error) {
        await mergeMe(meId, { kindDay: null }); // nothing was logged, so a later act may
        throw error;
      }
    } finally {
      logging.current = false;
    }
  }, [meId]);

  const value = useMemo<Pockets>(() => ({
    tuck,
    startTuck: (wrap) => setTuck({ key: newId(), wrap, paper: true }),
    endTuck: () => setTuck(null),
    afterSend(kind) {
      void noteRippleEvent(kind === 'jar' ? 'note-left' : 'pocket-gift');
      logKindness().catch((e: unknown) => console.warn('pet-pockets: kindness entry', e));
    },
  }), [tuck, logKindness]);

  return (
    <Ctx value={value}>
      {children}
      {result && (
        <CareToast key={result.entry.id} result={result} onDone={() => setResult(null)}
          onUndo={(ok) => { if (ok) mergeMe(meId, { kindDay: null }).catch((e: unknown) => console.warn('pet-pockets: undo', e)); }} />
      )}
    </Ctx>
  );
}

// The two-phone scenario swaps on a canvas board through this hook (spec 11.5). Development builds only.
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Move } from '@/kits/arcade-seaglass-kit';

export interface TotHook {
  hint(): Move | null;
  play(move: Move): Promise<void>;
  /** The board on screen, as text. */
  packed(): string;
  meters(): number[];
  /** Nothing is moving and the stored board is on screen. */
  rested(): boolean;
}

export function useDevHook(hook: TotHook): void {
  const latest = useRef(hook);
  useLayoutEffect(() => { latest.current = hook; });
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const holder = window as unknown as { __tot?: TotHook };
    const mine: TotHook = {
      hint: () => latest.current.hint(), play: (move) => latest.current.play(move), packed: () => latest.current.packed(),
      meters: () => latest.current.meters(), rested: () => latest.current.rested(),
    };
    holder.__tot = mine;
    return () => { if (holder.__tot === mine) delete holder.__tot; };
  }, []);
}

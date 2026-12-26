// The calm zone (spec section 8): topics, the gate and the breather. Everything of ours that can make a sound,
// buzz or move asks useFeel(), and inside <Calm> the answer is always nothing.
import { createContext, use, useMemo } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';

const CalmContext = createContext(false);

export function Calm({ children }: { children: ReactNode }): ReactElement {
  return <CalmContext value={true}>{children}</CalmContext>;
}
export const useCalm = (): boolean => use(CalmContext);

type Sound = Parameters<typeof sfx.play>[0];
type Touch = 'tap' | 'light' | 'medium' | 'success';
export interface Feel {
  /** slides, arcs and bobbing are off */
  still: boolean;
  calm: boolean;
  play(sound: Sound, volume?: number, delay?: number): void;
  touch(kind: Touch): void;
}
export function useFeel(): Feel {
  const calm = useCalm();
  const still = useReducedMotion();
  return useMemo(() => ({
    calm,
    still: still || calm,
    play: (sound, volume = 1, delay = 0) => {
      if (!calm) sfx.play(sound, { volume, delay });
    },
    touch: (kind) => {
      if (!calm) haptics[kind]();
    },
  }), [calm, still]);
}

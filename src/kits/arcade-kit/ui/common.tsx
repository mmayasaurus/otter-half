// Shared by every component of the kit: who the two people are, calm effects, and the score count-up.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { getPref, setPref, usePref } from '@/core/prefs';
import { useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { COMFORT_GLYPH, COMFORT_NAME } from '../logic/comfort';
import { background } from '../store/io';
import type { ComfortLevel } from '../types';

export interface People { me: Member | null; partner: Member | null; }

const PeopleContext = createContext<People | null>(null);
/** Overrides who the two people are: the kit's demo page and component tests run without a session. */
export const PeopleProvider = PeopleContext.Provider;

export function usePeople(): People {
  const override = useContext(PeopleContext);
  const { me, partner } = useSession();
  return useMemo(() => override ?? { me, partner }, [override, me, partner]);
}

export const NO_PARTNER_NAME = 'your partner';
export const nameOf = (member: Member | null | undefined): string => member?.name || NO_PARTNER_NAME;

// ---------------------------------------------------------------- calm effects

/** Shared with arcade-board-kit: the device preference is what every effect reads. */
export const CALM_KEY = 'arcade.calmEffects';

export function useCalmSetting(): [boolean, (on: boolean) => void] {
  const [pref] = usePref<boolean>(CALM_KEY, false);
  const [synced, setSynced] = useMySetting<boolean | null>(CALM_KEY, null);
  useEffect(() => {
    // A phone that never chose for itself starts with what I chose on another one.
    if (synced !== null && getPref<boolean | null>(CALM_KEY, null) === null) setPref<boolean>(CALM_KEY, synced);
  }, [synced]);
  const set = useCallback((on: boolean) => {
    setPref<boolean>(CALM_KEY, on);
    background('save calm effects', () => setSynced(on));
  }, [setSynced]);
  return [pref === true, set];
}

/** The platform's reduced motion or the arcade's own calm switch. */
export function useCalm(): boolean {
  const reduced = useReducedMotion();
  const [pref] = usePref<boolean>(CALM_KEY, false);
  return reduced || pref === true;
}

// ---------------------------------------------------------------- count-up

/**
 * Eases from 0 to `target` once `run` is true. `finish` jumps to the end. Off (calm) it shows the target at once.
 * `onTick` fires about every 80 ms with the progress 0..1, for the tick sound.
 */
export function useCountUp(
  target: number, opts: { ms: number; run: boolean; calm: boolean; onTick?: (progress: number) => void },
): { value: number; done: boolean; finish: () => void } {
  const { ms, run, calm } = opts;
  const [progress, setProgress] = useState(calm && run ? 1 : 0);
  const tick = useRef(opts.onTick);
  useEffect(() => {
    tick.current = opts.onTick;
  });
  useEffect(() => {
    if (!run) return undefined;
    if (calm) {
      setProgress(1);
      return undefined;
    }
    let raf = 0;
    let lastTick = 0;
    const begun = performance.now();
    const step = (at: number): void => {
      const p = Math.min(1, Math.max(0, (at - begun) / ms));
      setProgress((prev) => Math.max(prev, p));
      if (at - lastTick >= 80) {
        lastTick = at;
        tick.current?.(p);
      }
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // A hidden or throttled page must still end on the true number.
    const end = setTimeout(() => setProgress(1), ms + 50);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(end);
    };
  }, [run, calm, ms]);
  const finish = useCallback(() => setProgress(1), []);
  const eased = 1 - (1 - progress) ** 3;
  return { value: progress >= 1 ? target : Math.round(target * eased), done: progress >= 1, finish };
}

// ---------------------------------------------------------------- small shared bits

/** The level's little wave; the word is read out, and written next to it with `word`. */
export function ComfortMark({ level, word }: { level: ComfortLevel; word?: boolean }) {
  return (
    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
      <span aria-hidden="true" className="font-body font-extrabold">{COMFORT_GLYPH[level]}</span>
      {word ? COMFORT_NAME[level] : <span className="sr-only">{COMFORT_NAME[level]}</span>}
    </span>
  );
}

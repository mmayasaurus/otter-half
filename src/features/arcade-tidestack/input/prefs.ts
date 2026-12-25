// How this phone is steered. Kept on the device; only "left-handed" follows the person, because the whole arcade
// shares that switch.

import { useCallback, useMemo } from 'react';
import { usePref } from '@/core/prefs';
import { useMySetting } from '@/core/services';

export type Scheme = 'drag' | 'pads';

export interface ControlPrefs {
  scheme: Scheme;
  /** Sideways finger travel per column, in cells. */
  dragPerColumn: number;
  /** Taps on the left half turn the other way. */
  tapSides: boolean;
  /** Steps a pad is held before it repeats, and steps between repeats. */
  repeatDelay: number;
  repeatEvery: number;
}

export const DEFAULT_CONTROLS: ControlPrefs = { scheme: 'drag', dragPerColumn: 0.8, tapSides: true, repeatDelay: 10, repeatEvery: 3 };
export const DISTANCES = { relaxed: 1, standard: 0.8, quick: 0.6 } as const;
export type Distance = keyof typeof DISTANCES;

const KEY = 'arcade-tidestack.controls';

const between = (value: unknown, lo: number, hi: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : fallback;

/** Whatever is in storage, made safe to play with. */
export function cleanControls(raw: unknown): ControlPrefs {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<ControlPrefs>;
  const d = DEFAULT_CONTROLS;
  return {
    scheme: p.scheme === 'pads' ? 'pads' : 'drag',
    dragPerColumn: Object.values<number>(DISTANCES).includes(p.dragPerColumn as number) ? (p.dragPerColumn as number) : d.dragPerColumn,
    tapSides: p.tapSides !== false,
    repeatDelay: Math.round(between(p.repeatDelay, 6, 15, d.repeatDelay)),
    repeatEvery: Math.round(between(p.repeatEvery, 1, 6, d.repeatEvery)),
  };
}

export function distanceOf(prefs: ControlPrefs): Distance {
  return prefs.dragPerColumn >= DISTANCES.relaxed ? 'relaxed' : prefs.dragPerColumn <= DISTANCES.quick ? 'quick' : 'standard';
}

/** Steps are 60ths of a second; people read milliseconds. */
export const stepsToMs = (steps: number): number => Math.round((steps * 1000) / 60);

export function useControls(): [ControlPrefs, (patch: Partial<ControlPrefs>) => void] {
  const [raw, setRaw] = usePref<unknown>(KEY, null);
  const prefs = useMemo(() => cleanControls(raw), [raw]);
  const change = useCallback((patch: Partial<ControlPrefs>) => setRaw(cleanControls({ ...prefs, ...patch })), [prefs, setRaw]);
  return [prefs, change];
}

export function useLeftHanded(): [boolean, (on: boolean) => void] {
  const [left, setLeft] = useMySetting<boolean>('arcade.leftHanded', false);
  return [left === true, setLeft];
}

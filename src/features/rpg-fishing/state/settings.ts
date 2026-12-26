// This phone's own way of fishing. Nobody else ever sees any of it.
import { useReducedMotion } from '@/core/fx';
import { usePref } from '@/core/prefs';
import { sizeText, unitFor, type Unit } from '../logic/size';

const key = (name: string): string => `rpg-fishing.${name}`;
export interface FishingSettings {
  relaxed: boolean; setRelaxed(on: boolean): void;
  taps: boolean; setTaps(on: boolean): void;
  side: 'right' | 'left'; setSide(side: 'right' | 'left'): void;
  unit: Unit; setUnit(unit: Unit): void;
  /** No shake, no swing, still ripples. Follows reduced motion until somebody decides. */
  calm: boolean; setCalm(on: boolean): void;
  size(mm: number): string;
}
export function useFishingSettings(): FishingSettings {
  const reduced = useReducedMotion();
  const [relaxed, setRelaxed] = usePref(key('relaxed'), false);
  const [taps, setTaps] = usePref(key('taps'), false);
  const [side, setSide] = usePref<'right' | 'left'>(key('side'), 'right');
  const [unit, setUnit] = usePref<Unit>(key('unit'), unitFor(navigator.language));
  const [calm, setCalm] = usePref<boolean | null>(key('calm'), null);
  return { relaxed, setRelaxed, taps, setTaps, side, setSide, unit, setUnit, calm: calm ?? reduced, setCalm, size: (mm) => sizeText(mm, unit) };
}
export const MARKS = key('joint');
export const REELED = key('reeled');

// What the book remembers while it is open, and not a moment longer (spec 5.3).
import { sfx } from '@/core/fx';
import { useReducedMotion } from '@/core/fx';
import { useRpgUiPrefs } from '@/kits/rpg-ui';
import type { Filter } from './logic/timeline';
import type { Window } from './logic/seen';

/** A timeline as it was left for one of its scenes. */
export interface Place { rowId: string; filter: Filter; open: string[]; unfolded: string[]; limits: Record<string, number> }

let rustled = false;
let turned: Window | null = null;
const places = new Map<string, Place>();
const shown = new Set<string>();

export function openBook(): void {
  if (rustled) return;
  rustled = true;
  sfx.noise(2600, 0.16, { q: 0.7, volume: 0.25 });
}
/** React mounts twice while developing; a real leave is one that lasts. */
export function closeBook(): void {
  const wasOpen = rustled;
  setTimeout(() => { if (wasOpen && !window.location.pathname.startsWith('/f/rpg-chronicle')) { rustled = false; turned = null; places.clear(); shown.clear(); } }, 0);
}

/** "Turn the page" hands its window to the chapter it opens, where that ink dries. */
export const turnTo = (w: Window): void => { turned = w; };
export const justTurned = (): Window | null => turned;
export const pageDry = (): void => { turned = null; };

export const leavePlace = (chapterId: string, p: Place): void => { places.set(chapterId, p); };
export const placeIn = (chapterId: string): Place | undefined => places.get(chapterId);
export const forgetPlace = (chapterId: string): void => { places.delete(chapterId); };

export const wasShown = (key: string): boolean => shown.has(key);
export const markShown = (key: string): void => { shown.add(key); };

/** Nothing moves: reduced motion, or quick reveals. */
export function useStill(): boolean {
  const reduced = useReducedMotion();
  return useRpgUiPrefs().quickReveals || reduced;
}

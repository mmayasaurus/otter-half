// What the numbers around a board may say while its cascade is still playing.
import type { SgState, Step } from '@/kits/arcade-seaglass-kit';

/**
 * The rules are done the moment a swap is made; the animation is not. Until the board is at rest the HUD shows the
 * last board that was (`settled`), with only the spent moves and the current's countdown brought up to date, so that
 * score, goals and stars never give a cascade away. A helper's free moves (`free`) spend nothing.
 */
export function hudOf(settled: SgState, live: SgState, free = false): SgState {
  const made = live.movesMade - settled.movesMade;
  if (settled === live || made <= 0) return settled;
  return {
    ...settled,
    movesLeft: free ? settled.movesLeft : Math.max(0, settled.movesLeft - made),
    currentIn: Math.max(0, settled.currentIn - made),
  };
}

/** Steps the board has not been handed yet, joined with the ones that follow. A refused swap is not worth waiting for. */
export function joinSteps(waiting: Step[] | undefined, next: Step[]): Step[] {
  return !waiting || waiting[0]?.t === 'invalid' ? next : [...waiting, ...next];
}

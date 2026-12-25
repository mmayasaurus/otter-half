// The party sound palette: six fixed recipes over the platform's `sfx` and `haptics` (which already honour the
// device preferences). Later notes are scheduled with the platform's own `delay` option, not timers, so they
// stay in time and nothing fires after an unmount. No AudioContext and no navigator.vibrate in this kit.
import { haptics, sfx } from '@/core/fx';
import type { PartySfx } from './types';

/** A function called again within this many ms of its own last call is ignored. */
export const SFX_GUARD_MS = 80;

function clock(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

function guarded(recipe: () => void): () => void {
  let last = Number.NEGATIVE_INFINITY;
  return () => {
    const t = clock();
    if (t - last < SFX_GUARD_MS) return;
    last = t;
    try {
      recipe();
    } catch {
      /* sound is decoration: it never breaks a reveal */
    }
  };
}

export const partySfx: PartySfx = {
  /** A wax seal pressed down: SealButton. */
  seal: guarded(() => {
    sfx.play('place', { pitch: 0.8 });
    sfx.tone(523, 0.08, { delay: 0.06 });
    haptics.light();
  }),
  /** Both bubbles burst: RevealStage. */
  pop: guarded(() => {
    sfx.play('pop', { pitch: 1.1 });
    haptics.medium();
  }),
  /** Twin Tide: two bright notes a fifth apart. */
  twin: guarded(() => {
    sfx.play('match');
    sfx.tone(659, 0.12, { delay: 0.09 });
    sfx.tone(988, 0.18, { delay: 0.18 });
    haptics.success();
  }),
  /** New discovery: two rising notes. It sounds like finding something. */
  discovery: guarded(() => {
    sfx.play('flip');
    sfx.tone(587, 0.1, { delay: 0.09 });
    sfx.tone(784, 0.16, { delay: 0.18 });
    haptics.tap();
  }),
  /** A stamp slammed down: StampTray. */
  stamp: guarded(() => {
    sfx.play('place', { pitch: 0.6 });
    haptics.heavy();
  }),
  /** Paper sliding: ReadAloudBook. */
  pageTurn: guarded(() => {
    sfx.play('slide', { pitch: 1.2, volume: 0.5 });
    haptics.tap();
  }),
};
